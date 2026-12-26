import axios, { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import type {
  ApiResponse,
  MessageResponse,
  ApiErrorResponse,
  Listing,
  Plan,
  PlanType,
  PlanCreate,
  PlanUpdate,
  LeadStatusResponse,
  RevealContactResponse,
  CreateOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
  CashfreeSettings,
  CashfreeSettingsUpdate,
  RoleLimitsMap,
  RoleLimit,
  Employee,
  EmployeeCreate,
  EmployeeUpdate,
  RefCodeItem,
  Blog,
  MailSettings,
  MailSettingsUpdate,
  SignupGuideSettings,
  SocialLinksSettings,
  ToggleWishlistResponse,
  ListingStatsResponse,
  Enquiry,
  EnquiryCreate,
  EnquiryCounts,
  EnquiryStatus,
  PageMetadata,
  SupportConversation,
  SupportConversationListItem,
  SupportMessage,
  SupportAdminListResponse,
  SupportInitPayload,
  PageMetadataCreate,
  PageMetadataUpdate
} from '../types';

// Production builds call the API on their own origin: the host forwards /api and /uploads to the
// backend (see vercel.json). That keeps the HTTP-only auth cookie first-party; calling the backend's
// own domain makes it a third-party cookie, which browsers drop, so every signed-in request 401s.
// VITE_API_URL is only used by the local dev server.
export const API_BASE_URL: string = import.meta.env.PROD
  ? ''
  : (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

// Where /uploads images are fetched from. Locally this can point at the live backend
// (VITE_UPLOADS_URL) so photos uploaded on the live site show up in the dev server too.
const UPLOADS_BASE_URL: string = import.meta.env.PROD
  ? ''
  : (import.meta.env.VITE_UPLOADS_URL || 'https://tradecall.in').replace(/\/+$/, '');

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Send and receive HTTP-only cookies
  headers: {
    'Accept': 'application/json'
  }
});

let csrfToken: string | null = null;

export const setCsrfToken = (token: string | null): void => {
  csrfToken = token;
};

export const getCsrfToken = async (): Promise<string | null> => {
  if (csrfToken) return csrfToken;
  try {
    const res = await api.get<{ csrf_token?: string }>('/api/v1/auth/csrf');
    if (res.data?.csrf_token) {
      csrfToken = res.data.csrf_token;
      return csrfToken;
    }
  } catch (err: unknown) {
    console.error('Failed to obtain CSRF token', err);
  }
  return null;
};

// Request interceptor to attach CSRF token on state-changing calls
api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const method = config.method?.toLowerCase();
  if (method && ['post', 'put', 'patch', 'delete'].includes(method)) {
    const token = await getCsrfToken();
    if (token) {
      config.headers.set('X-CSRF-Token', token);
    }
  }
  return config;
});

export const getImageUrl = (path?: string | null): string => {
  if (!path) return '/placeholder-property.svg';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  const cleanKey = path.replace(/^\/?(uploads\/)?/, '');
  return `${UPLOADS_BASE_URL}/uploads/${cleanKey}`;
};

/** Standard message for failures where the server sent nothing readable (host error pages, timeouts). */
function statusErrorMessage(status: number | undefined, fallback: string): string {
  if (status === undefined) return 'Unable to reach the server. Please check your internet connection and try again.';
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return 'The requested resource was not found.';
  if (status === 408 || status === 504) return 'The server took too long to respond. Please try again.';
  if (status === 413) return 'The file you uploaded is too large.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status === 502 || status === 503) return 'The server is temporarily unavailable. Please try again in a minute.';
  if (status >= 500) return 'Something went wrong on our side. Please try again later.';
  return fallback;
}

/**
 * Safely extracts human-readable error message from an unknown error or Axios error.
 * Only messages the API itself sent (JSON `detail`/`message`) are shown verbatim; raw bodies such as
 * a host's HTML error page are replaced with a standard message for the status code.
 */
export function getApiErrorMessage(error: unknown, fallback = 'An unexpected error occurred'): string {
  if (!error) return fallback;
  if (axios.isAxiosError(error)) {
    let data = error.response?.data;
    // Some proxies hand the JSON body back as text; read its message instead of showing raw JSON.
    if (typeof data === 'string' && data.trim().startsWith('{')) {
      try { data = JSON.parse(data); } catch { /* not JSON: fall through to the status message */ }
    }
    if (data && typeof data === 'object') {
      const resp = data as ApiErrorResponse;
      if (typeof resp.detail === 'string') return resp.detail;
      if (Array.isArray(resp.detail) && resp.detail.length > 0) {
        const first = resp.detail[0];
        if (first?.msg) return first.msg;
      }
      if (typeof resp.message === 'string') return resp.message;
    }
    if (error.code === 'ECONNABORTED') return statusErrorMessage(408, fallback);
    return statusErrorMessage(error.response?.status, fallback);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

// --- Phase 2 API Endpoints ---

// Wishlist
export function getWishlist(idsOnly: true): Promise<AxiosResponse<ApiResponse<number[]>>>;
export function getWishlist(idsOnly?: false): Promise<AxiosResponse<ApiResponse<Listing[]>>>;
export function getWishlist(idsOnly?: boolean): Promise<AxiosResponse<ApiResponse<Listing[] | number[]>>> {
  return api.get('/api/v1/wishlist', { params: { ids_only: idsOnly } });
}

export const toggleWishlist = (listingId: number): Promise<AxiosResponse<ToggleWishlistResponse>> =>
  api.post('/api/v1/wishlist/toggle', { listing_id: listingId });

// Plans
export const getPlans = (all = false, type: PlanType = 'leads'): Promise<AxiosResponse<ApiResponse<Plan[]>>> =>
  api.get('/api/v1/plans', { params: { all: all ? 1 : 0, type } });

export const createPlan = (planData: PlanCreate): Promise<AxiosResponse<ApiResponse<Plan>>> =>
  api.post('/api/v1/plans', planData);

export const updatePlan = (planId: number, planData: PlanUpdate): Promise<AxiosResponse<ApiResponse<Plan>>> =>
  api.put(`/api/v1/plans/${planId}`, planData);

export const deletePlan = (planId: number): Promise<AxiosResponse<MessageResponse>> =>
  api.delete(`/api/v1/plans/${planId}`);

export const claimTrialPlan = (planId: number): Promise<AxiosResponse<ApiResponse<{ message: string; leads_balance: number; listing_limit: number; plan_expires_at: string | null }>>> =>
  api.post(`/api/v1/plans/${planId}/claim-trial`);

// Leads
export const getLeadStatus = (): Promise<AxiosResponse<LeadStatusResponse>> =>
  api.get('/api/v1/leads/status');

export const revealContact = (listingId: number): Promise<AxiosResponse<RevealContactResponse>> =>
  api.post('/api/v1/leads/reveal', { listing_id: listingId });

// Payments & Cashfree
export const createPaymentOrder = (planId: number, listingId?: number): Promise<AxiosResponse<CreateOrderResponse>> =>
  api.post('/api/v1/payments/create-order', { plan_id: planId, listing_id: listingId });

export const verifyPayment = (payload: VerifyPaymentRequest): Promise<AxiosResponse<VerifyPaymentResponse>> =>
  api.post('/api/v1/payments/verify', payload);

export const getCashfreeSettings = (): Promise<AxiosResponse<ApiResponse<CashfreeSettings>>> =>
  api.get('/api/v1/payments/admin/settings');

export const saveCashfreeSettings = (payload: CashfreeSettingsUpdate): Promise<AxiosResponse<ApiResponse<CashfreeSettings>>> =>
  api.post('/api/v1/payments/admin/settings', payload);

// --- Phase 3 API Endpoints ---

// Role Limits
export const getRoleLimits = (): Promise<AxiosResponse<ApiResponse<RoleLimitsMap | RoleLimit[]>>> =>
  api.get('/api/v1/admin/role-limits');

export const saveRoleLimits = (limits: RoleLimitsMap | { limits: RoleLimitsMap }): Promise<AxiosResponse<ApiResponse<RoleLimitsMap>>> => {
  const payload = 'limits' in limits ? limits : { limits };
  return api.post('/api/v1/admin/role-limits', payload);
};

// Business Associates / Employees
export const getEmployees = (params?: { start_date?: string; end_date?: string }): Promise<AxiosResponse<ApiResponse<Employee[]>>> =>
  api.get('/api/v1/employees', { params });

export const getPayoutSummary = (): Promise<AxiosResponse<ApiResponse<{ monthly_breakdown: Array<{ reference_code: string; year: number; month: number; month_label: string; count: number }> }>>> =>
  api.get('/api/v1/employees/payout-summary');

export const getEmployee = (id: number | string): Promise<AxiosResponse<ApiResponse<Employee>>> =>
  api.get(`/api/v1/employees/${id}`);

export const saveEmployee = (empData: EmployeeCreate | EmployeeUpdate | FormData): Promise<AxiosResponse<ApiResponse<Employee>>> =>
  api.post('/api/v1/employees', empData);

export const deleteEmployee = (id: number | string): Promise<AxiosResponse<MessageResponse>> =>
  api.delete(`/api/v1/employees/${id}`);

export const getRefCodes = (): Promise<AxiosResponse<ApiResponse<RefCodeItem[]>>> =>
  api.get('/api/v1/employees/ref-codes');

// Blogs
export const getBlogs = (): Promise<AxiosResponse<ApiResponse<Blog[]>>> =>
  api.get('/api/v1/blogs');

export const getBlogDetail = (slugOrId: string | number): Promise<AxiosResponse<ApiResponse<Blog>>> =>
  api.get(`/api/v1/blogs/detail/${slugOrId}`);

export const getAdminBlogs = (): Promise<AxiosResponse<ApiResponse<Blog[]>>> =>
  api.get('/api/v1/blogs/admin/all');

export const getAdminBlog = (id: number | string): Promise<AxiosResponse<ApiResponse<Blog>>> =>
  api.get(`/api/v1/blogs/admin/${id}`);

export const saveAdminBlog = (
  payload: Pick<Blog, 'title' | 'category' | 'content'> & Partial<Pick<Blog, 'permalink' | 'tags' | 'status' | 'author' | 'image_url' | 'meta_description'>> & { id?: number }
): Promise<AxiosResponse<ApiResponse<Blog>>> =>
  api.post('/api/v1/blogs/admin', payload, {
    params: payload.id ? { blog_id: payload.id } : undefined
  });

export const uploadBlogImage = (file: File): Promise<AxiosResponse<ApiResponse<{ url: string; key: string }>>> => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/api/v1/blogs/admin/upload-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const uploadBlogVideo = (file: File): Promise<AxiosResponse<ApiResponse<{ url: string; key: string }>>> => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/api/v1/blogs/admin/upload-video', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const deleteAdminBlog = (id: number | string): Promise<AxiosResponse<MessageResponse>> =>
  api.delete(`/api/v1/blogs/admin/${id}`);

// Mail Configuration (SMTP)
export const getMailSettings = (): Promise<AxiosResponse<ApiResponse<MailSettings>>> =>
  api.get('/api/v1/admin/settings/mail');

export const saveMailSettings = (settings: MailSettingsUpdate): Promise<AxiosResponse<ApiResponse<MailSettings>>> =>
  api.post('/api/v1/admin/settings/mail', settings);

export const sendTestMail = (testEmail: string): Promise<AxiosResponse<MessageResponse>> =>
  api.post('/api/v1/admin/settings/mail/test', { test_email: testEmail });

// Sign-up guide links (blog + video shown on Create Account)
export const getSignupGuide = (): Promise<AxiosResponse<ApiResponse<SignupGuideSettings>>> =>
  api.get('/api/v1/settings/signup-guide');

export const getAdminSignupGuide = (): Promise<AxiosResponse<ApiResponse<SignupGuideSettings>>> =>
  api.get('/api/v1/admin/settings/signup-guide');

export const saveSignupGuide = (settings: SignupGuideSettings): Promise<AxiosResponse<ApiResponse<SignupGuideSettings>>> =>
  api.post('/api/v1/admin/settings/signup-guide', settings);

// Social & footer links
export const getSocialLinks = (): Promise<AxiosResponse<ApiResponse<SocialLinksSettings>>> =>
  api.get('/api/v1/settings/social-links');

export const getAdminSocialLinks = (): Promise<AxiosResponse<ApiResponse<SocialLinksSettings>>> =>
  api.get('/api/v1/admin/settings/social-links');

export const saveSocialLinks = (settings: SocialLinksSettings): Promise<AxiosResponse<ApiResponse<SocialLinksSettings>>> =>
  api.post('/api/v1/admin/settings/social-links', settings);

// Listings Stats
export const getListingStats = (): Promise<AxiosResponse<ListingStatsResponse>> =>
  api.get('/api/v1/listings/stats');

export default api;

// --- Enquiries (Contact Us form) ---
export const submitEnquiry = (data: EnquiryCreate): Promise<AxiosResponse<MessageResponse>> =>
  api.post('/api/v1/enquiries', data);

export const getAdminEnquiries = (params?: { status?: string; search?: string }): Promise<AxiosResponse<ApiResponse<Enquiry[]>>> =>
  api.get('/api/v1/admin/enquiries', { params });

export const getEnquiryCounts = (): Promise<AxiosResponse<ApiResponse<EnquiryCounts>>> =>
  api.get('/api/v1/admin/enquiries/counts');

export const updateEnquiry = (id: number, data: { status?: EnquiryStatus; admin_note?: string }): Promise<AxiosResponse<ApiResponse<Enquiry>>> =>
  api.patch(`/api/v1/admin/enquiries/${id}`, data);

export const deleteEnquiry = (id: number): Promise<AxiosResponse<MessageResponse>> =>
  api.delete(`/api/v1/admin/enquiries/${id}`);

// --- Page Metadata (SEO) ---
export const getPageMetadataList = (): Promise<AxiosResponse<ApiResponse<PageMetadata[]>>> =>
  api.get('/api/v1/metadata');

export const getAdminPageMetadata = (): Promise<AxiosResponse<ApiResponse<PageMetadata[]>>> =>
  api.get('/api/v1/admin/metadata');

export const createPageMetadata = (data: PageMetadataCreate): Promise<AxiosResponse<ApiResponse<PageMetadata>>> =>
  api.post('/api/v1/admin/metadata', data);

export const updatePageMetadata = (id: number, data: PageMetadataUpdate): Promise<AxiosResponse<ApiResponse<PageMetadata>>> =>
  api.put(`/api/v1/admin/metadata/${id}`, data);

export const deletePageMetadata = (id: number): Promise<AxiosResponse<MessageResponse>> =>
  api.delete(`/api/v1/admin/metadata/${id}`);

// --- Audit Logs ---
export interface AuditLogChange {
  old: any;
  new: any;
}

export interface AuditLog {
  id: number;
  table_name: string;
  record_id: number;
  record_name?: string | null;
  action: 'CREATE' | 'UPDATE' | 'SOFT_DELETE' | 'RESTORE' | string;
  changes?: Record<string, AuditLogChange> | null;
  actor_id?: number | null;
  actor_email?: string | null;
  actor_role?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export interface AuditLogListResponse {
  status: string;
  data: {
    items: AuditLog[];
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
}

export const getAdminAuditLogs = (params?: {
  table_name?: string;
  action?: string;
  record_id?: number;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<AxiosResponse<AuditLogListResponse>> =>
  api.get('/api/v1/admin/audit-logs', { params });

export const getAdminAuditTables = (): Promise<AxiosResponse<ApiResponse<string[]>>> =>
  api.get('/api/v1/admin/audit-logs/tables');

// --- Backup & Restore ---
export interface BackupStats {
  tables: Record<string, number>;
  total_tables: number;
  total_records: number;
  images_count: number;
  images_size_bytes: number;
  images_size_formatted: string;
  storage_backend: string;
  upload_dir: string;
}

export interface BackupRestoreResult {
  mode: 'replace' | 'upsert';
  filename: string;
  tables_restored: Record<string, number>;
  total_records: number;
  images_restored: number;
}

export const getAdminBackupStats = (): Promise<AxiosResponse<ApiResponse<BackupStats>>> =>
  api.get('/api/v1/admin/backup/stats');

export const downloadAdminBackup = async (): Promise<void> => {
  const res = await api.get('/api/v1/admin/backup/export', { responseType: 'blob' });
  const blob = new Blob([res.data], { type: 'application/zip' });
  const disposition = (res.headers && (res.headers['content-disposition'] || res.headers['Content-Disposition'])) || '';
  let filename = `tradecall_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
  const match = disposition.match(/filename="?([^";]+)"?/);
  if (match && match[1]) {
    filename = match[1];
  }
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const restoreAdminBackup = (
  file: File,
  mode: 'replace' | 'upsert' = 'replace'
): Promise<AxiosResponse<ApiResponse<BackupRestoreResult>>> => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post(`/api/v1/admin/backup/restore?mode=${mode}`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout: 300000 // 5 minutes timeout for large restores
  });
};

// --- Customer Support Live Chat ---
export const initSupportConversation = (payload: SupportInitPayload): Promise<AxiosResponse<ApiResponse<SupportConversation>>> =>
  api.post('/api/v1/support/conversations/init', payload);

export const getSupportConversation = (sessionId: string): Promise<AxiosResponse<ApiResponse<SupportConversation>>> =>
  api.get(`/api/v1/support/conversations/${sessionId}`);

export const sendSupportVisitorMessage = (
  sessionId: string,
  message: string,
  attachmentUrl?: string
): Promise<AxiosResponse<ApiResponse<SupportMessage>>> =>
  api.post(`/api/v1/support/conversations/${sessionId}/messages`, {
    message,
    ...(attachmentUrl ? { attachment_url: attachmentUrl } : {})
  });

export const uploadSupportImage = (
  file: File,
  sessionId: string,
  message?: string
): Promise<AxiosResponse<ApiResponse<SupportMessage>>> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('session_id', sessionId);
  if (message) formData.append('message', message);
  return api.post('/api/v1/support/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const pollSupportMessages = (sessionId: string, afterId = 0): Promise<AxiosResponse<ApiResponse<SupportMessage[]>>> =>
  api.get(`/api/v1/support/conversations/${sessionId}/poll`, { params: { after_id: afterId } });

export const reopenSupportConversation = (sessionId: string): Promise<AxiosResponse<ApiResponse<SupportConversation>>> =>
  api.post(`/api/v1/support/conversations/${sessionId}/reopen`);

export const getMySupportTickets = (
  sessionIds?: string,
  phone?: string,
  name?: string,
  email?: string
): Promise<AxiosResponse<ApiResponse<SupportConversationListItem[]>>> =>
  api.get('/api/v1/support/conversations/my-tickets', {
    params: {
      ...(sessionIds ? { session_ids: sessionIds } : {}),
      ...(phone ? { phone } : {}),
      ...(name ? { name } : {}),
      ...(email ? { email } : {})
    }
  });

export const getAdminSupportConversations = (params: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<AxiosResponse<ApiResponse<SupportAdminListResponse>>> =>
  api.get('/api/v1/admin/support/conversations', { params });

export const getAdminSupportConversationDetail = (convId: number): Promise<AxiosResponse<ApiResponse<SupportConversation>>> =>
  api.get(`/api/v1/admin/support/conversations/${convId}`);

export const sendAdminSupportReply = (
  convId: number,
  message: string,
  attachmentUrl?: string
): Promise<AxiosResponse<ApiResponse<SupportMessage>>> =>
  api.post(`/api/v1/admin/support/conversations/${convId}/messages`, {
    message,
    ...(attachmentUrl ? { attachment_url: attachmentUrl } : {})
  });

export const uploadAdminSupportImage = (
  convId: number,
  file: File,
  message?: string
): Promise<AxiosResponse<ApiResponse<SupportMessage>>> => {
  const formData = new FormData();
  formData.append('file', file);
  if (message) formData.append('message', message);
  return api.post(`/api/v1/admin/support/conversations/${convId}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export const updateAdminSupportStatus = (convId: number, status: string): Promise<AxiosResponse<MessageResponse>> =>
  api.patch(`/api/v1/admin/support/conversations/${convId}/status`, { status });

export const deleteAdminSupportConversation = (convId: number): Promise<AxiosResponse<MessageResponse>> =>
  api.delete(`/api/v1/admin/support/conversations/${convId}`);



