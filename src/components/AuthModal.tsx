import { ShieldCheck, X } from 'lucide-react';
import type { AuthMode, AuthUser } from '../types/hsk';

interface AuthModalProps {
  open: boolean;
  user: AuthUser;
  mode: AuthMode;
  onClose: () => void;
}

export function AuthModal({ open, user, mode, onClose }: AuthModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-slate-900">
            <ShieldCheck className="h-5 w-5 text-red-700 shrink-0" />
            <h2 id="auth-modal-title" className="text-lg font-semibold">
              Đăng nhập / Nâng cấp VIP
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Đóng cửa sổ"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">{mode.phaseDescription}</p>

        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="flex items-center justify-between gap-2 text-slate-700">
            <span>Trạng thái hiện tại</span>
            <span className="font-semibold text-emerald-700">Mở khóa miễn phí</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-slate-700">
            <span>Tài khoản</span>
            <span className="font-medium text-slate-900">{user.name}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-slate-700">
            <span>Tệp điều khiển quyền</span>
            <code className="font-mono text-xs text-slate-900">public/auth.js</code>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            Tiếp tục học miễn phí
          </button>
        </div>
      </div>
    </div>
  );
}
