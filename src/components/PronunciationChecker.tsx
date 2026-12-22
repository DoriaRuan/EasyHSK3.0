import { AlertCircle, CheckCircle2, Mic, Square, Volume2, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { speakChinese } from '../lib/speech';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent {
  results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

interface PronunciationResult {
  heardRaw: string;
  heardClean: string;
  score: number;
  charStates: Array<{ char: string; matched: boolean }>;
}

interface PronunciationCheckerProps {
  targetWord: string;
  pinyin?: string;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function normalizeChinese(text: string): string {
  return text.replace(/[\s\p{P}\p{S}]+/gu, '').trim();
}

function computeEditDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function alignCharsWithLcs(target: string, heard: string): Array<{ char: string; matched: boolean }> {
  const m = target.length;
  const n = heard.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (target[i] === heard[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matchedFlags = new Array<boolean>(m).fill(false);
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (target[i] === heard[j]) {
      matchedFlags[i] = true;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  return Array.from(target).map((char, idx) => ({
    char,
    matched: matchedFlags[idx],
  }));
}

function evaluateTranscript(targetWord: string, heardRaw: string): PronunciationResult {
  const targetClean = normalizeChinese(targetWord);
  const heardClean = normalizeChinese(heardRaw);

  if (!targetClean) {
    return { heardRaw, heardClean, score: 0, charStates: [] };
  }

  if (!heardClean) {
    return {
      heardRaw,
      heardClean,
      score: 0,
      charStates: Array.from(targetClean).map((char) => ({ char, matched: false })),
    };
  }

  if (targetClean === heardClean) {
    return {
      heardRaw,
      heardClean,
      score: 100,
      charStates: Array.from(targetClean).map((char) => ({ char, matched: true })),
    };
  }

  const maxLen = Math.max(targetClean.length, heardClean.length);
  const distance = computeEditDistance(targetClean, heardClean);
  const score = Math.max(0, Math.min(100, Math.round(((maxLen - distance) / maxLen) * 100)));

  return {
    heardRaw,
    heardClean,
    score,
    charStates: alignCharsWithLcs(targetClean, heardClean),
  };
}

export function PronunciationChecker({ targetWord, pinyin }: PronunciationCheckerProps) {
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
    setListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
    }
  }, [targetWord]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    setListening(false);
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói. Vui lòng mở bằng Google Chrome hoặc Microsoft Edge.');
      return;
    }

    setErrorMsg(null);
    setResult(null);

    try {
      const recognition = new Ctor();
      recognition.lang = 'zh-CN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 3;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognition.onresult = (event) => {
        const resList = event.results[0];
        if (!resList || resList.length === 0) {
          setErrorMsg('Chưa nghe rõ giọng đọc. Bạn hãy thử nói lại gần micro hơn.');
          return;
        }

        let best: PronunciationResult | null = null;
        for (let i = 0; i < resList.length; i += 1) {
          const candidate = resList[i]?.transcript ?? '';
          const evaluated = evaluateTranscript(targetWord, candidate);
          if (!best || evaluated.score > best.score) {
            best = evaluated;
          }
        }
        if (best) setResult(best);
      };

      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMsg('Bạn chưa cấp quyền Micro. Hãy bật quyền truy cập micro trên thanh địa chỉ trình duyệt rồi thử lại.');
        } else if (event.error === 'no-speech') {
          setErrorMsg('Không phát hiện âm thanh. Vui lòng bấm micro và đọc to, rõ ràng từ vựng.');
        } else if (event.error === 'network') {
          setErrorMsg('Kết nối nhận diện giọng nói bị gián đoạn. Vui lòng kiểm tra mạng và thử lại.');
        } else {
          setErrorMsg('Chưa thể nhận diện phát âm lúc này. Vui lòng thử lại.');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setErrorMsg('Không thể khởi động micro. Hãy kiểm tra quyền truy cập micro của trình duyệt.');
    }
  };

  const verdict = result
    ? result.score === 100
      ? {
          tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
          scoreTone: 'text-emerald-700',
          label: 'Phát âm chuẩn xác!',
          Icon: CheckCircle2,
        }
      : result.score >= 50
        ? {
            tone: 'border-amber-200 bg-amber-50/70 text-amber-900',
            scoreTone: 'text-amber-700',
            label: 'Gần đúng — chú ý ký tự được tô đỏ',
            Icon: AlertCircle,
          }
        : {
            tone: 'border-red-200 bg-red-50/70 text-red-900',
            scoreTone: 'text-red-700',
            label: 'Chưa chuẩn — nghe mẫu rồi đọc lại nhé',
            Icon: XCircle,
          }
    : null;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Luyện nói & Chấm điểm phát âm</p>
          <p className="mt-0.5 text-xs text-slate-600">
            Đọc từ{' '}
            <span className="font-hanzi-sans font-semibold text-slate-900">{targetWord}</span>
            {pinyin ? <span className="font-mono text-slate-500"> ({pinyin})</span> : null} bằng giọng zh-CN
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => speakChinese(targetWord, { rate: 0.85 })}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Nghe mẫu</span>
          </button>

          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              listening
                ? 'bg-red-700 text-white hover:bg-red-800'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {listening ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Đang nghe... (Dừng)</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                <span>Luyện phát âm</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isSupported && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
          Trình duyệt của bạn chưa hỗ trợ nhận diện giọng nói. Vui lòng mở bằng <strong>Google Chrome</strong> hoặc{' '}
          <strong>Microsoft Edge</strong> để sử dụng tính năng micro chấm điểm phát âm.
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {result && verdict && (
        <div className={`mt-3 rounded-lg border p-3.5 ${verdict.tone}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <verdict.Icon className="h-4 w-4 shrink-0" />
              <span>{verdict.label}</span>
            </span>
            <span className={`font-mono text-lg font-semibold tabular-nums ${verdict.scoreTone}`}>
              {result.score}%
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-black/5 pt-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-600">Từ chuẩn:</span>
              <span className="inline-flex items-center gap-0.5 font-hanzi-sans text-base font-semibold">
                {result.charStates.map((cs, idx) => (
                  <span
                    key={`${cs.char}-${idx}`}
                    className={
                      cs.matched
                        ? 'text-emerald-700'
                        : 'text-red-700 underline decoration-red-600 decoration-2 underline-offset-4'
                    }
                    title={cs.matched ? 'Phát âm đúng' : 'Cần đọc rõ hơn ký tự này'}
                  >
                    {cs.char}
                  </span>
                ))}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-600">Hệ thống nghe được:</span>
              <span className="font-hanzi-sans text-base font-medium text-slate-900">
                {result.heardClean || result.heardRaw || '—'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
