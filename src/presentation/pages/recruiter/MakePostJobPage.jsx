import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { WORK_MODES } from '../../../domain/constants';
import { USER } from '../../../config/storageKeys';
import {
  createJobPost,
  updateJobPost,
  getJobPostById,
  getJobCategories,
  getJobDetails,
  createJobDetail,
  updateJobDetail,
  deleteJobDetail,
  getRecruiterProfile,
  getProvinces,
  getCompanyAddresses,
  getJobAddresses,
  syncJobAddresses,
  checkJobModeration,
} from '../../../infrastructure/api';
import { ROLES } from '../../../domain/constants/roles';
import RichTextEditor from '../../components/editor/RichTextEditor';
import RequiredSkillsInput from '../../components/recruiter/RequiredSkillsInput';

/**
 * MakePostJobPage - Trang Đăng Tin & Chỉnh Sửa Tin Tuyển Dụng
 * Tích hợp 100% dữ liệu thật từ Backend (Spring Boot + PostgreSQL).
 * Hỗ trợ chọn Danh mục ngành nghề (jobs_categories) dạng Dropdown.
 */
export default function MakePostJobPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editJobId = searchParams.get('id');
  const isEditing = Boolean(editJobId);

  // Thông tin chính bài đăng (bảng job_posts)
  const [formData, setFormData] = useState({
    title: '',
    category_id: '',
    vacancies: 1,
    education_requirement: 'Đại học trở lên',
    work_mode: 'onsite', // 'onsite' | 'remote' | 'hybrid'
    salary_min: '',
    salary_max: '',
    application_deadline: '',
    status: 'open', // 'draft' | 'open'
  });

  // Ngày hiện tại định dạng YYYY-MM-DD dùng để validate hạn chót
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Địa chỉ làm việc (bảng job_address)
  const [jobAddresses, setJobAddresses] = useState([
    {
      id: undefined,
      provinceId: '',
      addressDetail: '',
    },
  ]);
  const [provinces, setProvinces] = useState([]);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [companyAddresses, setCompanyAddresses] = useState([]);
  const [showCompanyAddrDropdown, setShowCompanyAddrDropdown] = useState(false);

  // Kỹ năng chuyên môn yêu cầu
  const [requiredSkills, setRequiredSkills] = useState([]);

  // Nội dung chi tiết bài đăng (bảng job_details: title, content)
  const [jobDetails, setJobDetails] = useState([
    {
      id: undefined,
      title: 'Mô tả công việc (Job Description)',
      content:
        '<ul><li>Tham gia phát triển và duy trì hệ thống ứng dụng web hiệu năng cao phục vụ người dùng lớn.</li><li>Phối hợp cùng Product Manager, UI/UX Designer và Backend Engineer để phát triển tính năng mới.</li><li>Tối ưu hóa hiệu năng ứng dụng, bảo đảm tính sẵn sàng và tốc độ tải trang.</li></ul>',
    },
    {
      id: undefined,
      title: 'Yêu cầu ứng viên (Requirements)',
      content:
        '<ul><li>Nắm vững kiến thức chuyên môn, ngôn ngữ lập trình và các framework liên quan.</li><li>Có hiểu biết về kiến trúc hệ thống hiện đại, RESTful API và cơ sở dữ liệu.</li><li>Tư duy giải quyết vấn đề tốt, trách nhiệm cao và khả năng làm việc nhóm.</li></ul>',
    },
    {
      id: undefined,
      title: 'Quyền lợi được hưởng (Benefits & Perks)',
      content:
        '<ul><li>Lương thưởng cạnh tranh, xét duyệt tăng lương định kỳ.</li><li>Thưởng tháng 13 + thưởng hiệu quả công việc.</li><li>Đầy đủ chế độ bảo hiểm theo quy định pháp luật và gói bảo hiểm sức khỏe bổ sung.</li><li>Môi trường làm việc năng động, lộ trình phát triển rõ ràng.</li></ul>',
    },
  ]);

  // Danh sách ID các chi tiết đã bị xóa khi chỉnh sửa (để gọi delete API)
  const [deletedDetailIds, setDeletedDetailIds] = useState([]);

  // Danh mục nghề nghiệp từ backend
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');

  // Thông tin nhà tuyển dụng & công ty
  const [recruiterInfo, setRecruiterInfo] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [noCompanyWarning, setNoCompanyWarning] = useState(false);

  // Trạng thái Form & Loading
  const [isLoadingJob, setIsLoadingJob] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const [formError, setFormError] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // 1. Tải thông tin hồ sơ Recruiter & Doanh nghiệp
  useEffect(() => {
    let active = true;

    const checkRecruiter = async () => {
      setLoadingProfile(true);
      try {
        const response = await getRecruiterProfile();
        const data = response?.data ?? response;
        if (!active) return;

        setRecruiterInfo(data);
        if (!data?.companyId) {
          setNoCompanyWarning(true);
        }
      } catch (err) {
        console.warn('Không thể kiểm tra hồ sơ recruiter:', err);
        if (active) {
          if (err?.response?.status === 401) {
            showToast('Vui lòng đăng nhập tài khoản nhà tuyển dụng.');
          }
        }
      } finally {
        if (active) setLoadingProfile(false);
      }
    };

    checkRecruiter();

    return () => {
      active = false;
    };
  }, []);

  // 2. Tải danh sách tỉnh / thành phố từ Backend API (GET /api/provinces)
  useEffect(() => {
    let active = true;

    const loadProvinces = async () => {
      setLoadingProvinces(true);
      try {
        const data = await getProvinces();
        const list = Array.isArray(data) ? data : data?.data ?? [];
        if (active) {
          setProvinces(list);
        }
      } catch (err) {
        console.warn('Lỗi khi tải danh sách tỉnh/thành:', err);
      } finally {
        if (active) setLoadingProvinces(false);
      }
    };

    loadProvinces();

    return () => {
      active = false;
    };
  }, []);

  // 3. Tải danh sách địa chỉ công ty để chọn nhanh khi tạo/sửa tin
  useEffect(() => {
    if (!recruiterInfo?.companyId) return;
    let active = true;

    const loadCompAddresses = async () => {
      try {
        const res = await getCompanyAddresses(recruiterInfo.companyId);
        const list = Array.isArray(res) ? res : res?.data ?? [];
        if (active) {
          setCompanyAddresses(list);
          // Nếu đang tạo tin mới và chưa chọn tỉnh nào, gợi ý địa chỉ đầu tiên của công ty
          if (!isEditing) {
            setJobAddresses((prev) => {
              if (prev.length === 1 && !prev[0].provinceId && list.length > 0) {
                const first = list[0];
                return [
                  {
                    id: undefined,
                    provinceId: first.provinceId || first.province?.id || '',
                    addressDetail: first.addressDetail || '',
                  },
                ];
              }
              return prev;
            });
          }
        }
      } catch (err) {
        console.warn('Lỗi tải địa chỉ công ty:', err);
      }
    };

    loadCompAddresses();

    return () => {
      active = false;
    };
  }, [recruiterInfo?.companyId, isEditing]);

  // 4. Tải danh mục nghề nghiệp từ Backend API (GET /api/jobs-categories)
  useEffect(() => {
    let active = true;

    const loadCategories = async () => {
      setLoadingCategories(true);
      setCategoriesError('');
      try {
        const response = await getJobCategories();
        const data = response?.data ?? response;
        const list = Array.isArray(data) ? data : data?.content ?? [];

        if (active) {
          setCategories(list);
          if (list.length > 0 && !formData.category_id) {
            setFormData((prev) => ({
              ...prev,
              category_id: prev.category_id || list[0].id,
            }));
          }
        }
      } catch (error) {
        console.error('Không thể tải danh mục ngành nghề:', error);
        if (active) {
          setCategoriesError('Không thể tải danh sách ngành nghề. Vui lòng tải lại trang.');
        }
      } finally {
        if (active) setLoadingCategories(false);
      }
    };

    loadCategories();

    return () => {
      active = false;
    };
  }, []);

  // 5. Nếu ở chế độ Chỉnh sửa (editJobId), tải dữ liệu tin tuyển dụng & địa chỉ hiện có
  useEffect(() => {
    if (!editJobId) return;

    let active = true;
    setIsLoadingJob(true);

    const loadExistingJob = async () => {
      try {
        const [jobRes, detailsRes, addressesRes] = await Promise.all([
          getJobPostById(editJobId),
          getJobDetails(editJobId),
          getJobAddresses(editJobId).catch(() => []),
        ]);

        if (!active) return;

        const job = jobRes?.data ?? jobRes;
        const detailsData = detailsRes?.data ?? detailsRes;
        const detailsList = Array.isArray(detailsData) ? detailsData : [];
        const addressesData = addressesRes?.data ?? addressesRes;
        const addressesList = Array.isArray(addressesData) ? addressesData : [];

        if (job) {
          setFormData({
            title: job.title || '',
            category_id: job.categoryId || '',
            vacancies: job.vacancies || 1,
            education_requirement: job.educationalRequirement || 'Đại học trở lên',
            work_mode: job.workingMode || 'onsite',
            salary_min: job.salaryMin != null ? job.salaryMin : '',
            salary_max: job.salaryMax != null ? job.salaryMax : '',
            application_deadline: job.applicationDeadline || '',
            status: job.status || 'open',
          });
          setRequiredSkills(Array.isArray(job.requiredSkills) ? job.requiredSkills : []);
        }

        if (addressesList.length > 0) {
          setJobAddresses(
            addressesList.map((a) => ({
              id: a.id,
              provinceId: a.provinceId || a.province?.id || '',
              addressDetail: a.addressDetail || '',
            }))
          );
        } else if (job?.addresses && job.addresses.length > 0) {
          setJobAddresses(
            job.addresses.map((a) => ({
              id: a.id,
              provinceId: a.provinceId || '',
              addressDetail: a.addressDetail || '',
            }))
          );
        }

        if (detailsList.length > 0) {
          setJobDetails(
            detailsList.map((d) => ({
              id: d.id,
              title: d.title || '',
              content: d.content || '',
            }))
          );
        }
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu tin tuyển dụng:', err);
        if (active) {
          setFormError('Không thể tải dữ liệu tin tuyển dụng cần chỉnh sửa.');
          showToast('Không thể tải dữ liệu tin tuyển dụng.');
        }
      } finally {
        if (active) setIsLoadingJob(false);
      }
    };

    loadExistingJob();

    return () => {
      active = false;
    };
  }, [editJobId]);

  // Quản lý địa chỉ làm việc (bảng job_address)
  const addAddressItem = () => {
    setJobAddresses((prev) => [
      ...prev,
      {
        id: undefined,
        provinceId: '',
        addressDetail: '',
      },
    ]);
  };

  const updateAddressItem = (index, field, value) => {
    setJobAddresses((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const removeAddressItem = (index) => {
    if (jobAddresses.length <= 1) {
      showToast('Cần ít nhất một địa chỉ làm việc cho vị trí tuyển dụng.');
      return;
    }
    setJobAddresses((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddCompanyAddress = (compAddr) => {
    const provId = compAddr.provinceId || compAddr.province?.id;
    const detail = compAddr.addressDetail || '';

    const exists = jobAddresses.some(
      (a) =>
        Number(a.provinceId) === Number(provId) &&
        (a.addressDetail || '').trim() === detail.trim()
    );
    if (exists) {
      showToast('Địa chỉ này đã có trong danh sách làm việc.');
      return;
    }

    setJobAddresses((prev) => {
      if (prev.length === 1 && !prev[0].provinceId && !prev[0].addressDetail) {
        return [{ id: undefined, provinceId: provId, addressDetail: detail }];
      }
      return [...prev, { id: undefined, provinceId: provId, addressDetail: detail }];
    });
    showToast('Đã thêm địa chỉ từ công ty!');
  };

  // Quản lý các mục nội dung chi tiết (job_details)
  const addJobDetail = () => {
    setJobDetails((prev) => [
      ...prev,
      {
        id: undefined,
        title: 'Thông tin bổ sung / Quy trình ứng tuyển',
        content: '',
      },
    ]);
  };

  const updateJobDetailItem = (index, field, value) => {
    setJobDetails((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const removeJobDetail = (index) => {
    if (jobDetails.length <= 1) {
      showToast('Cần ít nhất một mục nội dung chi tiết.');
      return;
    }
    const target = jobDetails[index];
    if (target.id) {
      setDeletedDetailIds((prev) => [...prev, target.id]);
    }
    setJobDetails((prev) => prev.filter((_, i) => i !== index));
  };

  // Xử lý gửi Form (submitStatus: 'draft' hoặc 'open')
  const handleSave = async (submitStatus) => {
    setFormError('');

    if (isSubmitting) return;

    if (noCompanyWarning) {
      setFormError('Tài khoản chưa hoàn tất thông tin công ty. Vui lòng cập nhật hồ sơ doanh nghiệp.');
      showToast('Chưa có thông tin công ty hợp lệ.');
      return;
    }

    // 1. Validation tiêu đề
    if (!formData.title.trim()) {
      setFormError('Vui lòng nhập tiêu đề tin tuyển dụng.');
      showToast('Vui lòng nhập tiêu đề tin tuyển dụng.');
      return;
    }

    // 2. Validation danh mục nghề nghiệp
    if (!formData.category_id) {
      setFormError('Vui lòng chọn ngành nghề / danh mục công việc.');
      showToast('Vui lòng chọn ngành nghề.');
      return;
    }

    // 3. Validation địa chỉ làm việc
    const validAddresses = jobAddresses
      .filter((a) => a.provinceId)
      .map((a) => ({
        id: a.id,
        provinceId: Number(a.provinceId),
        addressDetail: a.addressDetail?.trim() || null,
      }));

    if (validAddresses.length === 0) {
      setFormError('Vui lòng chọn ít nhất một tỉnh/thành phố cho địa chỉ làm việc.');
      showToast('Vui lòng chọn địa chỉ làm việc.');
      return;
    }

    // 4. Validation số lượng tuyển (> 0)
    const vacanciesNum = Number(formData.vacancies);
    if (!vacanciesNum || vacanciesNum <= 0) {
      setFormError('Số lượng tuyển dụng phải lớn hơn 0.');
      showToast('Số lượng tuyển phải lớn hơn 0.');
      return;
    }

    // 5. Validation mức lương
    const minSalary =
      formData.salary_min !== '' && formData.salary_min != null
        ? Number(formData.salary_min)
        : null;
    const maxSalary =
      formData.salary_max !== '' && formData.salary_max != null
        ? Number(formData.salary_max)
        : null;

    if (minSalary !== null && minSalary < 0) {
      setFormError('Mức lương tối thiểu không được âm.');
      showToast('Lương tối thiểu không được âm.');
      return;
    }

    if (maxSalary !== null && maxSalary < 0) {
      setFormError('Mức lương tối đa không được âm.');
      showToast('Lương tối đa không được âm.');
      return;
    }

    if (minSalary !== null && maxSalary !== null && minSalary > maxSalary) {
      setFormError('Mức lương tối thiểu không được lớn hơn mức lương tối đa.');
      showToast('Lương tối thiểu không được lớn hơn lương tối đa.');
      return;
    }

    // 6. Validation hạn chót nộp hồ sơ khi đăng tin (open)
    if (submitStatus === 'open' && !formData.application_deadline) {
      setFormError('Vui lòng chọn hạn chót nộp hồ sơ khi đăng tin.');
      showToast('Vui lòng chọn hạn chót nộp hồ sơ.');
      return;
    }

    if (formData.application_deadline && formData.application_deadline < todayStr) {
      setFormError(`Hạn chót nộp hồ sơ (${formData.application_deadline}) không được ở trong quá khứ hoặc trước ngày hôm nay (${todayStr}).`);
      showToast('Hạn chót nộp hồ sơ không được ở trước hôm nay.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Chuẩn bị payload khớp chuẩn DTO backend JobPostRequest
      // submitForReview: true khi gửi duyệt, false khi chỉ lưu nháp
      const submitForReview = submitStatus === 'open';
      const jobPayload = {
        title: formData.title.trim(),
        categoryId: Number(formData.category_id),
        vacancies: vacanciesNum,
        workingMode: formData.work_mode,
        educationalRequirement: formData.education_requirement?.trim() || null,
        applicationDeadline: formData.application_deadline || null,
        salaryMin: minSalary,
        salaryMax: maxSalary,
        status: 'draft',
        postingType: 'FREE',
        durationDays: null,
        submitForReview: submitForReview,
        addresses: validAddresses,
        requiredSkills: requiredSkills,
      };

      const currentUserRole = typeof window !== 'undefined'
        ? JSON.parse(localStorage.getItem(USER) || '{}')?.role
        : null;

      // Chỉ gửi companyId và postedById khi là quản trị viên (Admin).
      // Với Recruiter, backend tự động trích xuất từ phiên đăng nhập HttpOnly cookie.
      if (currentUserRole === ROLES.ADMIN) {
        if (recruiterInfo?.companyId) {
          jobPayload.companyId = Number(recruiterInfo.companyId);
        }
        if (recruiterInfo?.id) {
          jobPayload.postedById = Number(recruiterInfo.id);
        }
      }

      let targetJobId = editJobId;

      if (isEditing) {
        // Cập nhật tin tuyển dụng hiện có
        await updateJobPost(editJobId, jobPayload);
      } else {
        // Tạo tin tuyển dụng mới
        const res = await createJobPost(jobPayload);
        const createdJob = res?.data ?? res;
        targetJobId = createdJob?.id;

        if (!targetJobId) {
          throw new Error('Máy chủ không trả về mã tin tuyển dụng.');
        }
      }

      // Lưu danh sách địa chỉ làm việc (bảng job_address)
      try {
        await syncJobAddresses(targetJobId, validAddresses);
      } catch (addrErr) {
        console.warn('Lỗi cập nhật địa chỉ tin tuyển dụng:', addrErr);
      }

      // Xóa các mục chi tiết đã bị xóa trong danh sách (khi chỉnh sửa)
      if (isEditing && deletedDetailIds.length > 0) {
        for (const delId of deletedDetailIds) {
          try {
            await deleteJobDetail(targetJobId, delId);
          } catch (err) {
            console.warn(`Lỗi khi xóa mục chi tiết #${delId}:`, err);
          }
        }
      }

      // Lưu các mục nội dung chi tiết (bảng job_details: title, content)
      for (const detail of jobDetails) {
        const title = detail.title?.trim();
        const content = detail.content?.trim();

        if (!title && !content) continue;

        const detailPayload = {
          title: title || 'Chi tiết tin tuyển dụng',
          content: content || '',
        };

        if (detail.id) {
          await updateJobDetail(targetJobId, detail.id, detailPayload);
        } else {
          await createJobDetail(targetJobId, detailPayload);
        }
      }

      // Tích hợp AI kiểm duyệt nội dung tin tuyển dụng tự động
      if (submitStatus === 'open' || isEditing) {
        try {
          showToast('Đang phân tích kiểm duyệt nội dung bằng AI...');
          const modRes = await checkJobModeration(targetJobId);
          const modData = modRes?.data ?? modRes;

          if (modData?.moderationStatus === 'pending_review') {
            showToast('Tin đã gửi duyệt! AI phát hiện một số nội dung cần Quản trị viên xem xét kỹ trước khi công khai.', 'warning');
          } else if (modData?.moderationStatus === 'passed') {
            showToast('Nội dung đã vượt qua kiểm duyệt AI sơ bộ! Tin đang chờ Quản trị viên phê duyệt công khai.', 'success');
          } else {
            showToast('Tin tuyển dụng đã được gửi và đang chờ Quản trị viên kiểm duyệt!', 'success');
          }
        } catch (aiErr) {
          console.warn('Lỗi phân tích AI tự động:', aiErr);
          showToast('Tin tuyển dụng đã gửi và đang chờ Quản trị viên kiểm duyệt!', 'success');
        }
      } else {
        showToast('Lưu bản nháp tin tuyển dụng thành công!');
      }

      // Chuyển hướng về trang danh sách sau khi lưu
      setTimeout(() => {
        navigate('/recruiter/jobs');
      }, 1500);
    } catch (error) {
      console.error('Lỗi khi lưu tin tuyển dụng:', error);
      const serverMessage =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Không thể lưu tin tuyển dụng. Vui lòng kiểm tra lại thông tin.';

      setFormError(serverMessage);
      showToast(serverMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingJob) {
    return (
      <div className="max-w-5xl mx-auto py-16 flex flex-col items-center justify-center space-y-3">
        <div className="w-10 h-10 border-4 border-[#eaedff] border-t-[#005c55] rounded-full animate-spin" />
        <p className="text-sm font-semibold text-[#6e7977]">
          Đang tải dữ liệu tin tuyển dụng...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#131b2e] text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-2.5 border border-[#97f5cc]/40 animate-bounce">
          <span className="material-symbols-outlined text-[#97f5cc] text-[22px]">
            check_circle
          </span>
          <span className="text-xs sm:text-sm font-semibold">{toastMsg}</span>
        </div>
      )}

      {/* Cảnh báo chưa có công ty */}
      {noCompanyWarning && (
        <div className="p-4 rounded-xl bg-[#fff7ed] border border-[#ffedd5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-[#ea580c] text-[22px] shrink-0 mt-0.5">
              warning
            </span>
            <div>
              <p className="font-bold text-[#9a3412]">
                Tài khoản chưa hoàn tất thông tin công ty!
              </p>
              <p className="text-[#c2410c] mt-0.5">
                Bạn cần hoàn thiện hồ sơ doanh nghiệp trước khi có thể đăng tin tuyển dụng lên hệ thống.
              </p>
            </div>
          </div>
          <Link
            to="/recruiter/company-info"
            className="px-3.5 py-1.5 bg-[#ea580c] hover:bg-[#c2410c] text-white font-bold rounded-lg transition-colors shrink-0 text-center text-xs"
          >
            Cập nhật công ty ngay
          </Link>
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1.5">
              <Link to="/recruiter/jobs" className="hover:text-[#005c55] inline-flex items-center gap-1 transition-colors">
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                <span>Quản lý tin đăng</span>
              </Link>
              <span>/</span>
              <span className="text-slate-700">{isEditing ? `Sửa tin #${editJobId}` : 'Tạo tin mới'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {isEditing ? 'Chỉnh sửa tin tuyển dụng' : 'Đăng tin tuyển dụng mới'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Hoàn thiện thông tin vị trí, kỹ năng yêu cầu và mô tả công việc để thu hút ứng viên phù hợp.
            </p>
          </div>

          {recruiterInfo?.companyName && (
            <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs font-bold text-[#005c55] shrink-0">
              <span className="material-symbols-outlined text-[18px]">apartment</span>
              <span>{recruiterInfo.companyName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Thông báo lỗi Form nếu có */}
      {formError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px] shrink-0">error</span>
          <span>{formError}</span>
        </div>
      )}

      {/* Form chính */}
      <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
        {/* PHẦN 1: THÔNG TIN VỊ TRÍ & KỸ NĂNG */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <span className="w-7 h-7 rounded-lg bg-[#005c55]/10 text-[#005c55] flex items-center justify-center text-xs font-extrabold shrink-0">
              1
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Thông tin vị trí &amp; Kỹ năng
              </h2>
              <p className="text-xs text-slate-500">
                Tiêu đề, ngành nghề và các kỹ năng chuyên môn ứng viên cần có.
              </p>
            </div>
          </div>

          {/* Tiêu đề tin */}
          <div>
            <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
              Tiêu đề tin tuyển dụng <span className="text-[#ba1a1a]">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="VD: Tuyển Lập Trình Viên Backend (Java / Spring Boot)..."
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none font-semibold text-sm text-slate-900 border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 transition-all"
            />
          </div>

          {/* ── DROPDOWN: NGÀNH NGHỀ / DANH MỤC ── */}
          <div>
            <label className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5 mb-1.5">
              <span className="material-symbols-outlined text-[#005c55] text-[18px]">category</span>
              <span>Ngành nghề / Danh mục</span>
              <span className="text-[#ba1a1a]">*</span>
            </label>
            <select
              value={formData.category_id}
              onChange={(e) => {
                const newCatId = Number(e.target.value);
                setFormData({ ...formData, category_id: newCatId });
              }}
              disabled={loadingCategories || categories.length === 0}
              className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 text-sm font-semibold text-slate-900 cursor-pointer transition-all"
            >
              {loadingCategories ? (
                <option value="">Đang tải danh mục nghề nghiệp...</option>
              ) : categories.length === 0 ? (
                <option value="">Chưa có dữ liệu danh mục</option>
              ) : (
                categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))
              )}
            </select>
            {categoriesError && (
              <p className="text-[11px] text-[#ba1a1a] mt-1">{categoriesError}</p>
            )}
          </div>

          {/* Kỹ năng chuyên môn yêu cầu (required_skills) */}
          <div className="pt-1 border-t border-slate-100">
            <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
              Kỹ năng chuyên môn yêu cầu (Required Skills)
            </label>
            <RequiredSkillsInput
              value={requiredSkills}
              onChange={setRequiredSkills}
            />
          </div>
        </div>

        {/* PHẦN 2: CHẾ ĐỘ, MỨC LƯƠNG & THỜI HẠN */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <span className="w-7 h-7 rounded-lg bg-[#005c55]/10 text-[#005c55] flex items-center justify-center text-xs font-extrabold shrink-0">
              2
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Chế độ làm việc, Mức lương &amp; Thời hạn
              </h2>
              <p className="text-xs text-slate-500">
                Thiết lập chỉ tiêu tuyển dụng, yêu cầu bằng cấp, đãi ngộ và hạn nộp hồ sơ.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
                Số lượng tuyển <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={formData.vacancies}
                onChange={(e) =>
                  setFormData({ ...formData, vacancies: Math.max(1, parseInt(e.target.value) || 1) })
                }
                className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 text-sm font-semibold text-slate-900 transition-all"
              />
            </div>

            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
                Yêu cầu trình độ học vấn
              </label>
              <select
                value={formData.education_requirement}
                onChange={(e) =>
                  setFormData({ ...formData, education_requirement: e.target.value })
                }
                className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 text-sm font-semibold text-slate-900 cursor-pointer transition-all"
              >
                <option value="Đại học trở lên">Đại học trở lên</option>
                <option value="Cao đẳng">Cao đẳng</option>
                <option value="Trung cấp / Nghề">Trung cấp / Nghề</option>
                <option value="Không yêu cầu bằng cấp">Không yêu cầu bằng cấp</option>
              </select>
            </div>

            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
                Hình thức làm việc <span className="text-[#ba1a1a]">*</span>
              </label>
              <select
                value={formData.work_mode}
                onChange={(e) => setFormData({ ...formData, work_mode: e.target.value })}
                className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 text-sm font-semibold text-slate-900 cursor-pointer transition-all"
              >
                <option value="onsite">Tại văn phòng (Onsite)</option>
                <option value="remote">Làm việc từ xa (Remote)</option>
                <option value="hybrid">Linh hoạt kết hợp (Hybrid)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
                Mức lương (VNĐ) <span className="text-xs font-normal text-slate-500">(Để trống nếu Thỏa thuận)</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="500000"
                  min="0"
                  placeholder="Từ (VD: 15000000)"
                  value={formData.salary_min}
                  onChange={(e) => setFormData({ ...formData, salary_min: e.target.value })}
                  className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 font-semibold text-sm text-slate-900 transition-all"
                />
                <input
                  type="number"
                  step="500000"
                  min="0"
                  placeholder="Đến (VD: 25000000)"
                  value={formData.salary_max}
                  onChange={(e) => setFormData({ ...formData, salary_max: e.target.value })}
                  className="w-full h-11 px-3.5 bg-slate-50 rounded-xl outline-none border border-slate-200 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15 font-semibold text-sm text-slate-900 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-800 block mb-1.5">
                Hạn chót nộp hồ sơ <span className="text-[#ba1a1a]">*</span>
              </label>
              <input
                type="date"
                required
                min={todayStr}
                autoComplete="off"
                value={formData.application_deadline}
                onChange={(e) =>
                  setFormData({ ...formData, application_deadline: e.target.value })
                }
                className={`w-full h-11 px-3.5 rounded-xl outline-none font-semibold text-sm cursor-pointer transition-all ${
                  formData.application_deadline && formData.application_deadline < todayStr
                    ? 'bg-amber-50 border-2 border-amber-400 text-amber-900 focus:bg-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-900 focus:border-[#005c55] focus:bg-white focus:ring-2 focus:ring-[#005c55]/15'
                }`}
              />
              {formData.application_deadline && formData.application_deadline < todayStr && (
                <div className="flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 mt-2 font-medium">
                  <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">
                    warning
                  </span>
                  <span>
                    <strong>Cảnh báo thời gian:</strong> Ngày đã chọn (<code>{formData.application_deadline}</code>) ở trước ngày hôm nay (<code>{todayStr}</code>). Vui lòng chọn ngày từ hôm nay trở đi!
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* PHẦN 3: ĐỊA CHỈ & KHU VỰC LÀM VIỆC (Bảng: job_address) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#005c55]/10 text-[#005c55] flex items-center justify-center text-xs font-extrabold shrink-0">
                3
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Địa chỉ &amp; Khu vực làm việc <span className="text-[#ba1a1a]">*</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Xác định nơi ứng viên sẽ đến làm việc. Hỗ trợ thêm nhiều chi nhánh.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Nút chọn nhanh từ địa chỉ công ty */}
              {companyAddresses.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCompanyAddrDropdown((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#e6f4ea] hover:bg-[#c2e7cc] text-xs font-bold text-[#137333] transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">domain</span>
                    <span>Chọn từ địa chỉ công ty</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_drop_down</span>
                  </button>

                  {showCompanyAddrDropdown && (
                    <div className="absolute right-0 mt-1 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-[#eaedff] p-2 z-30 space-y-1">
                      <div className="text-[11px] font-bold text-[#6e7977] px-2 py-1 border-b border-[#eaedff]">
                        Địa chỉ hiện có của công ty:
                      </div>
                      {companyAddresses.map((cAddr, cIdx) => {
                        const provName =
                          cAddr.provinceName || cAddr.province?.name || 'Tỉnh thành';
                        const detail = cAddr.addressDetail || '';
                        return (
                          <button
                            key={cAddr.id || cIdx}
                            type="button"
                            onClick={() => {
                              handleAddCompanyAddress(cAddr);
                              setShowCompanyAddrDropdown(false);
                            }}
                            className="w-full text-left p-2 rounded-xl hover:bg-[#f2f3ff] transition-colors flex items-start gap-2"
                          >
                            <span className="material-symbols-outlined text-[#005c55] text-base shrink-0 mt-0.5">
                              pin_drop
                            </span>
                            <div className="text-xs">
                              <p className="font-bold text-[#131b2e]">{provName}</p>
                              <p className="text-[11px] text-[#55605e] line-clamp-1">
                                {detail || 'Không có địa chỉ chi tiết'}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Nút thêm dòng địa chỉ */}
              <button
                type="button"
                onClick={addAddressItem}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f2f3ff] hover:bg-[#eaedff] text-xs font-bold text-[#005c55] transition-colors shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">add_location_alt</span>
                <span>Thêm địa chỉ</span>
              </button>
            </div>
          </div>

          {/* Danh sách địa chỉ làm việc */}
          <div className="space-y-3">
            {jobAddresses.map((addr, idx) => (
              <div
                key={addr.id ?? idx}
                className="p-4 bg-[#f8f9fe] rounded-2xl border border-[#eaedff] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#005c55] text-white flex items-center justify-center text-[10px] font-bold">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-xs text-[#131b2e]">
                      Địa điểm làm việc {idx + 1}
                    </span>
                  </div>

                  {jobAddresses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAddressItem(idx)}
                      className="p-1.5 text-[#6e7977] hover:text-[#ba1a1a] hover:bg-[#ffdad6]/60 rounded-xl transition-colors"
                      title="Xóa địa điểm này"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Cột 1: Tỉnh / Thành phố */}
                  <div>
                    <label className="text-[11px] font-bold text-[#131b2e] block mb-1">
                      Tỉnh / Thành phố <span className="text-[#ba1a1a]">*</span>
                    </label>
                    <select
                      value={addr.provinceId || ''}
                      onChange={(e) => updateAddressItem(idx, 'provinceId', e.target.value)}
                      disabled={loadingProvinces}
                      className="w-full p-2.5 bg-white rounded-xl outline-none border border-[#eaedff] focus:border-[#005c55] font-semibold text-xs cursor-pointer transition-colors"
                    >
                      <option value="">-- Chọn Tỉnh / Thành phố --</option>
                      {provinces.map((prov) => (
                        <option key={prov.id} value={prov.id}>
                          {prov.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Cột 2 + 3: Địa chỉ chi tiết */}
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-[#131b2e] block mb-1">
                      Địa chỉ chi tiết (Tòa nhà, số nhà, ngõ/đường, phường/xã)
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Tầng 6, Keangnam Landmark 72, Mễ Trì, Nam Từ Liêm..."
                      value={addr.addressDetail || ''}
                      onChange={(e) => updateAddressItem(idx, 'addressDetail', e.target.value)}
                      maxLength={255}
                      className="w-full p-2.5 bg-white rounded-xl outline-none border border-[#eaedff] focus:border-[#005c55] font-medium text-xs transition-colors"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PHẦN 4: NỘI DUNG CHI TIẾT TIN TUYỂN DỤNG (Bảng: job_details) */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#005c55]/10 text-[#005c55] flex items-center justify-center text-xs font-extrabold shrink-0">
                4
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Nội dung chi tiết tin tuyển dụng
                </h2>
                <p className="text-xs text-slate-500">
                  Tạo các mục: Mô tả công việc, Yêu cầu ứng viên, Quyền lợi...
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={addJobDetail}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-[#005c55] transition-colors shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span>Thêm mục nội dung</span>
            </button>
          </div>

          <div className="space-y-4">
            {jobDetails.map((detail, idx) => (
              <div
                key={detail.id ?? idx}
                className="p-5 bg-slate-50/70 rounded-2xl border border-slate-200/80 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1">
                    <span className="w-6 h-6 rounded-lg bg-[#005c55]/10 text-[#005c55] flex items-center justify-center text-xs font-bold shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      required
                      value={detail.title}
                      onChange={(e) => updateJobDetailItem(idx, 'title', e.target.value)}
                      placeholder="Tiêu đề mục chi tiết (VD: Mô tả công việc, Yêu cầu ứng viên, Quyền lợi...)"
                      className="w-full h-10 px-3.5 bg-white font-bold text-sm text-slate-900 rounded-xl border border-slate-200 outline-none focus:border-[#005c55] focus:ring-2 focus:ring-[#005c55]/15 transition-all"
                    />
                  </div>

                  {jobDetails.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeJobDetail(idx)}
                      className="p-2 text-slate-400 hover:text-[#ba1a1a] hover:bg-red-50 rounded-xl transition-colors shrink-0 cursor-pointer"
                      title="Xóa mục này"
                    >
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                  )}
                </div>

                <RichTextEditor
                  content={detail.content}
                  onChange={(html) => updateJobDetailItem(idx, 'content', html)}
                  placeholder="Nhập nội dung chi tiết cho mục này. Sử dụng thanh công cụ để định dạng, chèn danh sách, màu sắc, liên kết hoặc bảng..."
                />
              </div>
            ))}
          </div>
        </div>

        {/* Action Controls: Phân biệt rõ Lưu nháp vs Đăng tin */}
        <div className="bg-white p-4 sm:px-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 italic">
              * Tin tuyển dụng sẽ được AI quét kiểm duyệt và chuyển Admin phê duyệt trước khi hiển thị công khai.
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/recruiter/jobs')}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition-colors text-center disabled:opacity-50 cursor-pointer"
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                onClick={() => handleSave('draft')}
                disabled={isSubmitting || noCompanyWarning}
                className="px-5 py-2.5 rounded-xl bg-white border border-[#005c55] text-[#005c55] hover:bg-emerald-50 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">draft</span>
                <span>{isSubmitting ? 'Đang lưu...' : 'Lưu bản nháp'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSave('open')}
                disabled={isSubmitting || noCompanyWarning}
                className="px-6 py-2.5 rounded-xl bg-[#005c55] hover:bg-[#007952] text-white font-bold text-xs sm:text-sm shadow-md shadow-[#005c55]/20 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[.98] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isEditing ? 'save' : 'send'}
                </span>
                <span>
                  {isSubmitting
                    ? 'Đang kiểm duyệt AI & lưu...'
                    : isEditing
                    ? 'Cập nhật & Gửi duyệt'
                    : 'Đăng tin (Gửi duyệt)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
