import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastMessage {
  tipo: 'exito' | 'error';
  texto: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const isSuccess = toast.tipo === 'exito';

  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      className={`fixed bottom-5 right-5 z-[60] max-w-md flex items-start gap-3 px-4 py-3 rounded-lg border shadow-lg transition-opacity ${
        isSuccess
          ? 'bg-white border-[#BBF7D0] text-[#14532D]'
          : 'bg-white border-[#FECACA] text-[#7F1D1D]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
      )}
      <p className="text-sm font-medium leading-snug">{toast.texto}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar aviso"
        className="text-[#64748B] hover:text-[#0F172A] shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
