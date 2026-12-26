import { AlertCircle, RefreshCw } from "lucide-react";

interface ApiErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ApiErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: ApiErrorStateProps) {
  return (
    <div className="aurelia-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-editorial text-xl font-semibold text-[#141414]">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#6B655D]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#141414]/15 bg-white px-4 py-2 text-xs font-medium text-[#141414] transition hover:border-[#B89758] hover:bg-[#FAF8F5]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}
