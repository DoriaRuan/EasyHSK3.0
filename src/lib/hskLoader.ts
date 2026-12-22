import type { AuthModule, LevelModule } from '../types/hsk';

declare global {
  interface Window {
    HSKAuth?: AuthModule;
    __HSK_DATA__?: Record<number, Partial<LevelModule>>;
  }
}

const levelCache = new Map<number, LevelModule>();
const pendingLevels = new Map<number, Promise<LevelModule>>();
let authModulePromise: Promise<AuthModule> | null = null;

/**
 * Tải lười (Lazy Load) tệp dữ liệu cấp độ từ /data/hsk{level}.js thông qua thẻ <script type="module">.
 * Cách này giữ nguyên tệp gốc trong thư mục public/data/, tránh bị Vite chặn dynamic import()
 * và đảm bảo trình duyệt chỉ tải đúng file cấp độ khi người dùng bấm chọn.
 */
export async function loadHskLevel(level: number): Promise<LevelModule> {
  if (levelCache.has(level)) {
    return levelCache.get(level)!;
  }

  if (pendingLevels.has(level)) {
    return pendingLevels.get(level)!;
  }

  const normalize = (raw?: Partial<LevelModule>): LevelModule => ({
    LEVEL_INFO: raw?.LEVEL_INFO,
    LESSONS: Array.isArray(raw?.LESSONS) ? raw.LESSONS : [],
  });

  if (typeof window !== 'undefined' && window.__HSK_DATA__?.[level]) {
    const normalized = normalize(window.__HSK_DATA__[level]);
    levelCache.set(level, normalized);
    return normalized;
  }

  const promise = new Promise<LevelModule>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-hsk-level="${level}"]`);
    const script = existing ?? document.createElement('script');

    const cleanup = () => {
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
      pendingLevels.delete(level);
    };

    const onLoad = () => {
      const normalized = normalize(window.__HSK_DATA__?.[level]);
      levelCache.set(level, normalized);
      cleanup();
      resolve(normalized);
    };

    const onError = () => {
      cleanup();
      reject(new Error(`Không thể tải tệp dữ liệu /data/hsk${level}.js`));
    };

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    if (!existing) {
      script.type = 'module';
      script.src = `/data/hsk${level}.js`;
      script.dataset.hskLevel = String(level);
      document.head.appendChild(script);
    }
  });

  pendingLevels.set(level, promise);
  return promise;
}

/**
 * Lấy bộ điều khiển quyền truy cập tách rời từ thẻ <script type="module" src="/auth.js"> trong index.html.
 * Giai đoạn 2 chỉ cần thay tệp public/auth.js là toàn bộ ứng dụng tự động dùng Supabase.
 */
export function loadAuthController(): Promise<AuthModule> {
  if (typeof window !== 'undefined' && window.HSKAuth) {
    return Promise.resolve(window.HSKAuth);
  }

  if (!authModulePromise) {
    authModulePromise = new Promise<AuthModule>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        window.removeEventListener('hsk-auth-ready', onReady);
        if (window.HSKAuth) resolve(window.HSKAuth);
        else reject(new Error('Không tìm thấy bộ điều khiển window.HSKAuth từ /auth.js'));
      }, 4000);

      const onReady = () => {
        window.clearTimeout(timeout);
        window.removeEventListener('hsk-auth-ready', onReady);
        if (window.HSKAuth) resolve(window.HSKAuth);
        else reject(new Error('Khởi tạo /auth.js không thành công'));
      };

      window.addEventListener('hsk-auth-ready', onReady);
    });
  }

  return authModulePromise;
}
