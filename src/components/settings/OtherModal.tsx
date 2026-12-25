import { useRef, useState } from 'react';
import { Download, Eye, EyeOff, RotateCcw, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import { useAfit } from '@/state/AfitContext';
import { loadSavedPin, savePin } from '@/storage/pinStorage';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface OtherModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAvatar: () => void;
}

export function OtherModal({ open, onClose, onOpenAvatar }: OtherModalProps) {
  const { today, userName, workouts, setUserName, exportJson, importJson, restoreDemo, clearAllWorkouts } =
    useAfit();
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pin, setPin] = useState(() => loadSavedPin());
  const [showPin, setShowPin] = useState(false);

  const handleExport = () => {
    const content = exportJson();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afit-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatus('Backup exportado.');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    const raw = await file.text();
    const res = importJson(raw);
    setStatus(res.ok ? `${res.count} treinos importados.` : res.error);
  };

  return (
    <Modal open={open} onClose={onClose} title="outros" maxWidthClass="max-w-md">
      <div className="space-y-5">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#737373]">
            Seu nome
          </span>
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            maxLength={40}
            className="w-full rounded-xl border border-[#EAEAEA] px-3 py-2.5 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </label>

        <Button
          variant="outline"
          size="md"
          className="w-full justify-start"
          onClick={() => {
            onClose();
            onOpenAvatar();
          }}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Personalizar boneco
        </Button>

        <div className="space-y-1.5 border-t border-[#EAEAEA] pt-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#737373]">
              PIN de acesso da IA
            </span>
            <div className="flex items-center gap-2">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  savePin(e.target.value);
                }}
                placeholder="Salvo apenas neste aparelho"
                className="min-w-0 flex-1 rounded-xl border border-[#EAEAEA] px-3 py-2.5 text-sm font-bold text-[#111111] tabular-nums focus:border-[#111111] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#EAEAEA] text-[#111111] hover:border-[#111111]"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>
        </div>

        <div className="space-y-2 border-t border-[#EAEAEA] pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
            Backup local ({workouts.length} treinos)
          </p>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outfit" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Exportar JSON
            </Button>
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              Importar JSON
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              void handleImport(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        <div className="space-y-2 border-t border-[#EAEAEA] pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#737373]">
            Dados de exemplo
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                restoreDemo();
                setStatus('Dados de exemplo restaurados.');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar demo
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                clearAllWorkouts();
                setStatus('Todos os treinos foram apagados.');
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar tudo
            </Button>
          </div>
        </div>

        {status ? (
          <p className="rounded-xl border border-[#111111] px-3 py-2 text-center text-xs font-bold text-[#111111]">
            {status}
          </p>
        ) : null}

        <p className="text-center text-[11px] font-medium text-[#737373]">
          afit · ferramenta informativa local-first. Não substitui orientação profissional.
        </p>
      </div>
    </Modal>
  );
}
