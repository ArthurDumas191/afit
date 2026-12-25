import { useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { resolveDynamicColor } from '@/engine/contrast';
import { useAfit } from '@/state/AfitContext';
import type {
  AvatarBottomStyle,
  AvatarHairStyle,
  AvatarShoeStyle,
  AvatarTopStyle,
} from '@/types/domain';
import { Modal } from '@/components/ui/Modal';
import { MinimalAvatar, type AvatarPose } from './MinimalAvatar';

const HAIR_STYLES: Array<{ id: AvatarHairStyle; label: string }> = [
  { id: 'bald', label: 'Careca' },
  { id: 'short', label: 'Curto' },
  { id: 'curly', label: 'Cacheado' },
  { id: 'bun', label: 'Coque' },
  { id: 'cap', label: 'Boné' },
];

const TOP_STYLES: Array<{ id: AvatarTopStyle; label: string }> = [
  { id: 'tshirt', label: 'Camiseta' },
  { id: 'tank', label: 'Regata' },
  { id: 'hoodie', label: 'Moletom' },
];

const BOTTOM_STYLES: Array<{ id: AvatarBottomStyle; label: string }> = [
  { id: 'shorts', label: 'Short' },
  { id: 'pants', label: 'Calça' },
];

const SHOE_STYLES: Array<{ id: AvatarShoeStyle; label: string }> = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'runner', label: 'Runner' },
  { id: 'high', label: 'Cano alto' },
];

const OUTFIT_PRESETS = [
  '#2563EB',
  '#DC2626',
  '#111111',
  '#16A34A',
  '#F97316',
  '#7C3AED',
  '#FEF08A',
  '#FFFFFF',
];

const HAIR_PRESETS = [
  '#18181B',
  '#5C3D2E',
  '#A16207',
  '#DC2626',
  '#2563EB',
  '#71717A',
  '#FDE68A',
  '#FFFFFF',
];

const SKIN_PRESETS = [
  { hex: '#F3D2B8', label: 'Claro' },
  { hex: '#E0B699', label: 'Médio' },
  { hex: '#C68B59', label: 'Oliva' },
  { hex: '#8D5524', label: 'Retinto' },
  { hex: '#52321B', label: 'Escuro' },
  { hex: '#D4D4D8', label: 'Mono' },
];

interface AvatarCustomizerModalProps {
  open: boolean;
  onClose: () => void;
}

export function AvatarCustomizerModal({ open, onClose }: AvatarCustomizerModalProps) {
  const { avatar, updateAvatar } = useAfit();
  const [previewPose, setPreviewPose] = useState<AvatarPose>('neutral');
  const outfitContrast = resolveDynamicColor(avatar.outfitColor);
  const hairContrast = resolveDynamicColor(avatar.hairColor);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Personalizar boneco"
      subtitle="As cores da roupa e do cabelo definem os destaques do afit."
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#EAEAEA] bg-white py-5">
          <div className="w-36 aspect-[5/7] shrink-0">
            <MinimalAvatar config={avatar} pose={previewPose} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <span className="badge-outfit rounded-full px-2.5 py-0.5 text-[11px] font-bold">
              roupa {outfitContrast.needsDarkBorder ? '· borda' : ''}
            </span>
            <span className="badge-hair rounded-full px-2.5 py-0.5 text-[11px] font-bold">
              cabelo {hairContrast.needsDarkBorder ? '· borda' : ''}
            </span>
            <button
              type="button"
              onClick={() => setPreviewPose((p) => (p === 'thumbsUp' ? 'neutral' : 'thumbsUp'))}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                previewPose === 'thumbsUp'
                  ? 'bg-[#111111] text-white'
                  : 'border border-[#EAEAEA] bg-white text-[#737373] hover:border-[#111111] hover:text-[#111111]'
              }`}
            >
              <ThumbsUp className="h-3 w-3" />
              {previewPose === 'thumbsUp' ? 'Pose normal' : 'Ver joia'}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {/* Cabelo */}
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#111111]">
              Estilo de cabelo
            </p>
            <div className="flex flex-wrap gap-1.5">
              {HAIR_STYLES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateAvatar({ hairStyle: item.id })}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    avatar.hairStyle === item.id
                      ? 'badge-hair'
                      : 'border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cor do cabelo */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                Cor do cabelo (--color-hair)
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#525252]">
                <span>{avatar.hairColor.toUpperCase()}</span>
                <input
                  type="color"
                  aria-label="Escolher cor do cabelo"
                  value={avatar.hairColor}
                  onChange={(e) => updateAvatar({ hairColor: e.target.value.toUpperCase() })}
                  className="h-6 w-8 cursor-pointer rounded border border-[#111111] bg-white p-0"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {HAIR_PRESETS.map((hex) => {
                const c = resolveDynamicColor(hex);
                const selected = avatar.hairColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Cor de cabelo ${hex}`}
                    onClick={() => updateAvatar({ hairColor: hex })}
                    className={`h-8 w-8 cursor-pointer rounded-full transition-transform hover:scale-105 ${
                      selected ? 'ring-2 ring-[#111111] ring-offset-2' : ''
                    }`}
                    style={{
                      backgroundColor: hex,
                      border: `1.5px solid ${c.needsDarkBorder ? '#111111' : hex}`,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Roupa */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                Parte de cima
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TOP_STYLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateAvatar({ topStyle: item.id })}
                    className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                      avatar.topStyle === item.id
                        ? 'badge-outfit'
                        : 'border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                Parte de baixo
              </p>
              <div className="flex flex-wrap gap-1.5">
                {BOTTOM_STYLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateAvatar({ bottomStyle: item.id })}
                    className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                      avatar.bottomStyle === item.id
                        ? 'bg-[#111111] text-white'
                        : 'border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                Tênis
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SHOE_STYLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateAvatar({ shoeStyle: item.id })}
                    className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                      avatar.shoeStyle === item.id
                        ? 'bg-[#111111] text-white'
                        : 'border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Cor da roupa */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                Cor da roupa (--color-outfit)
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#525252]">
                <span>{avatar.outfitColor.toUpperCase()}</span>
                <input
                  type="color"
                  aria-label="Escolher cor da roupa"
                  value={avatar.outfitColor}
                  onChange={(e) => updateAvatar({ outfitColor: e.target.value.toUpperCase() })}
                  className="h-6 w-8 cursor-pointer rounded border border-[#111111] bg-white p-0"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {OUTFIT_PRESETS.map((hex) => {
                const c = resolveDynamicColor(hex);
                const selected = avatar.outfitColor.toUpperCase() === hex.toUpperCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Cor de roupa ${hex}`}
                    onClick={() => updateAvatar({ outfitColor: hex })}
                    className={`h-8 w-8 cursor-pointer rounded-full transition-transform hover:scale-105 ${
                      selected ? 'ring-2 ring-[#111111] ring-offset-2' : ''
                    }`}
                    style={{
                      backgroundColor: hex,
                      border: `1.5px solid ${c.needsDarkBorder ? '#111111' : hex}`,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Tom de pele */}
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#111111]">
              Tom de pele (naturais + monocromático)
            </p>
            <div className="flex flex-wrap gap-2">
              {SKIN_PRESETS.map((preset) => {
                const selected = avatar.skinTone.toUpperCase() === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => updateAvatar({ skinTone: preset.hex })}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
                      selected
                        ? 'border-2 border-[#111111] bg-white text-[#111111]'
                        : 'border-[#E5E5E5] bg-white text-[#525252] hover:border-[#111111]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-[#111111]"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
