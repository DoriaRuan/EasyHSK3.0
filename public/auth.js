/**
 * auth.js — Bộ điều khiển quyền truy cập tách rời (Giai đoạn 1: Free Beta)
 *
 * KIẾN TRÚC MỞ RỘNG 2 GIAI ĐOẠN:
 * - Giai đoạn 1 (hiện tại): Toàn bộ bài học mở miễn phí. Hàm canAccessLesson()
 *   luôn trả về true và hiển thị banner trải nghiệm miễn phí.
 * - Giai đoạn 2 (Supabase): Chỉ cần thay thế duy nhất nội dung file này để kết nối
 *   Supabase Auth (đăng nhập bằng Số điện thoại + Mật khẩu) và kiểm tra gói VIP.
 *   Giao diện chính và các file dữ liệu trong thư mục data/ không cần chỉnh sửa.
 *
 * Ví dụ cấu trúc khi nâng cấp Giai đoạn 2:
 *   import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
 *   const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
 *   export async function canAccessLesson(level, lessonNumber) { ... }
 */

const listeners = new Set();

const BETA_USER = {
  id: null,
  name: 'Khách trải nghiệm',
  phone: null,
  tier: 'beta',
  isLoggedIn: false,
};

let authDialogOpen = false;

function notify() {
  const snapshot = getAuthState();
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getAuthMode() {
  return {
    mode: 'free-beta',
    bannerText: 'Phiên bản trải nghiệm miễn phí - Đang mở khóa toàn bộ bài học',
    ctaLabel: 'Đăng nhập / Nâng cấp VIP',
    phaseDescription:
      'Hiện tại toàn bộ bài học đang mở tự do để bạn trải nghiệm. Ở Giai đoạn 2, chỉ cần thay thế tệp auth.js bằng kết nối Supabase (SĐT + Mật khẩu) để kích hoạt tài khoản và phân quyền VIP.',
  };
}

export function getCurrentUser() {
  return { ...BETA_USER };
}

/**
 * Kiểm tra quyền truy cập một bài học cụ thể.
 * Giai đoạn 1 luôn trả về true.
 * @param {number} level - Cấp độ HSK (1–6)
 * @param {number} lessonNumber - Số thứ tự bài học
 * @returns {boolean}
 */
export function canAccessLesson(level, lessonNumber) {
  void level;
  void lessonNumber;
  return true;
}

export function getAuthState() {
  return {
    user: getCurrentUser(),
    mode: getAuthMode(),
    dialogOpen: authDialogOpen,
  };
}

export function openAuthDialog() {
  authDialogOpen = true;
  notify();
}

export function closeAuthDialog() {
  authDialogOpen = false;
  notify();
}

export function subscribeAuth(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Hỗ trợ truy cập toàn cục nếu gọi từ script thuần
if (typeof window !== 'undefined') {
  window.HSKAuth = {
    getAuthMode,
    getCurrentUser,
    canAccessLesson,
    getAuthState,
    openAuthDialog,
    closeAuthDialog,
    subscribeAuth,
  };
  window.dispatchEvent(new CustomEvent('hsk-auth-ready', { detail: window.HSKAuth }));
}
