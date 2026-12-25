import { motion, useReducedMotion } from 'framer-motion';
import { resolveDynamicColor } from '@/engine/contrast';
import type { AvatarConfig } from '@/types/domain';

export type AvatarPose = 'neutral' | 'thumbsUp';

interface MinimalAvatarProps {
  config: AvatarConfig;
  pose?: AvatarPose;
  className?: string;
}

/**
 * Boneco 2D SVG minimalista em proporção vertical limpa (200x280, 5:7),
 * arredondado em formas cápsula bem espaçadas e SEM rosto (sem olhos nem boca).
 * Suporta pose `neutral` e `thumbsUp` ("joia" após registrar qualquer treino no dia).
 */
export function MinimalAvatar({
  config,
  pose = 'neutral',
  className = '',
}: MinimalAvatarProps) {
  const prefersReducedMotion = useReducedMotion();
  const outfit = resolveDynamicColor(config.outfitColor);
  const hair = resolveDynamicColor(config.hairColor);
  const skin = resolveDynamicColor(config.skinTone);

  const outfitStroke = outfit.needsDarkBorder ? '#111111' : outfit.hex;
  const outfitStrokeWidth = outfit.needsDarkBorder ? 2.5 : 0;
  const hairStroke = hair.needsDarkBorder ? '#111111' : hair.hex;
  const hairStrokeWidth = hair.needsDarkBorder ? 2.5 : 0;
  const skinStroke = skin.needsDarkBorder ? '#111111' : 'transparent';
  const skinStrokeWidth = skin.needsDarkBorder ? 2 : 0;

  return (
    <svg
      viewBox="0 0 200 280"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={
        pose === 'thumbsUp'
          ? 'Boneco minimalista do afit dando joia'
          : 'Boneco minimalista do afit'
      }
      className={`block h-full w-full ${className}`}
    >
      {/* Apoio suave no chão */}
      <ellipse cx="100" cy="264" rx="44" ry="6" fill="#EBEBEB" />

      {/* Cabelo — camada traseira */}
      {config.hairStyle === 'bun' ? (
        <circle
          cx="100"
          cy="18"
          r="12"
          fill={hair.hex}
          stroke={hairStroke}
          strokeWidth={hairStrokeWidth}
        />
      ) : null}

      {config.hairStyle === 'curly' ? (
        <g fill={hair.hex} stroke={hairStroke} strokeWidth={hairStrokeWidth}>
          <circle cx="74" cy="44" r="13" />
          <circle cx="126" cy="44" r="13" />
          <circle cx="83" cy="28" r="13" />
          <circle cx="117" cy="28" r="13" />
          <circle cx="100" cy="24" r="14" />
          <circle cx="72" cy="59" r="9" />
          <circle cx="128" cy="59" r="9" />
        </g>
      ) : null}

      {/* Pescoço */}
      <rect
        x="90"
        y="78"
        width="20"
        height="18"
        rx="9"
        fill={skin.hex}
        stroke={skinStroke}
        strokeWidth={skinStrokeWidth}
      />

      {/* Cabeça circular limpa (sem rosto) */}
      <circle
        cx="100"
        cy="54"
        r="27"
        fill={skin.hex}
        stroke={skinStroke}
        strokeWidth={skinStrokeWidth}
      />

      {/* Cabelo — camada frontal */}
      {config.hairStyle === 'short' ? (
        <path
          d="M72 52C72 34.5 84.5 23 100 23C115.5 23 128 34.5 128 52C122 43 113 39 100 39C87 39 78 43 72 52Z"
          fill={hair.hex}
          stroke={hairStroke}
          strokeWidth={hairStrokeWidth}
          strokeLinejoin="round"
        />
      ) : null}

      {config.hairStyle === 'bun' ? (
        <path
          d="M72 53C72 35.5 84.5 24 100 24C115.5 24 128 35.5 128 53C122 44 113 40 100 40C87 40 78 44 72 53Z"
          fill={hair.hex}
          stroke={hairStroke}
          strokeWidth={hairStrokeWidth}
          strokeLinejoin="round"
        />
      ) : null}

      {config.hairStyle === 'cap' ? (
        <g fill={hair.hex} stroke={hairStroke} strokeWidth={hairStrokeWidth}>
          <path d="M71 49C71 32.5 84 22 100 22C116 22 129 32.5 129 49H71Z" />
          <rect x="69" y="43" width="76" height="8" rx="4" />
        </g>
      ) : null}

      {/* Braço esquerdo (sempre relaxado) */}
      <rect
        x="42"
        y="99"
        width="18"
        height="72"
        rx="9"
        fill={skin.hex}
        stroke={skinStroke}
        strokeWidth={skinStrokeWidth}
      />

      {/* Braço direito — neutro */}
      {pose === 'neutral' ? (
        <rect
          x="140"
          y="99"
          width="18"
          height="72"
          rx="9"
          fill={skin.hex}
          stroke={skinStroke}
          strokeWidth={skinStrokeWidth}
        />
      ) : null}

      {/* Parte superior da roupa */}
      {config.topStyle === 'hoodie' ? (
        <g fill={outfit.hex} stroke={outfitStroke} strokeWidth={outfitStrokeWidth}>
          <rect x="78" y="88" width="44" height="16" rx="8" />
          {/* Manga esquerda */}
          <rect x="41" y="96" width="20" height="62" rx="10" />
          {/* Manga direita (apenas quando neutro) */}
          {pose === 'neutral' ? <rect x="139" y="96" width="20" height="62" rx="10" /> : null}
          {/* Tronco */}
          <rect x="67" y="95" width="66" height="78" rx="22" />
        </g>
      ) : config.topStyle === 'tshirt' ? (
        <g fill={outfit.hex} stroke={outfitStroke} strokeWidth={outfitStrokeWidth}>
          <rect x="41" y="96" width="20" height="32" rx="10" />
          {pose === 'neutral' ? <rect x="139" y="96" width="20" height="32" rx="10" /> : null}
          <rect x="67" y="94" width="66" height="78" rx="20" />
        </g>
      ) : (
        <g fill={outfit.hex} stroke={outfitStroke} strokeWidth={outfitStrokeWidth}>
          <rect x="70" y="95" width="60" height="76" rx="18" />
          <rect x="74" y="89" width="12" height="15" rx="6" />
          {pose === 'neutral' ? <rect x="114" y="89" width="12" height="15" rx="6" /> : <rect x="114" y="89" width="12" height="15" rx="6" />}
        </g>
      )}

      {/* Braço direito — pose "thumbsUp" (joia erguido, limpo e arredondado) */}
      {pose === 'thumbsUp' ? (
        <motion.g
          initial={prefersReducedMotion ? { rotate: 0 } : { rotate: 14, y: 4 }}
          animate={{ rotate: 0, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: 'easeOut' }}
          style={{ transformOrigin: '138px 112px' }}
        >
          {/* Braço horizontal/inclinado saindo do ombro até o cotovelo */}
          <rect
            x="133"
            y="104"
            width="38"
            height="18"
            rx="9"
            fill={config.topStyle === 'hoodie' ? outfit.hex : skin.hex}
            stroke={config.topStyle === 'hoodie' ? outfitStroke : skinStroke}
            strokeWidth={config.topStyle === 'hoodie' ? outfitStrokeWidth : skinStrokeWidth}
          />
          {/* Manga curta se camiseta */}
          {config.topStyle === 'tshirt' ? (
            <rect
              x="131"
              y="102"
              width="24"
              height="22"
              rx="10"
              fill={outfit.hex}
              stroke={outfitStroke}
              strokeWidth={outfitStrokeWidth}
            />
          ) : null}
          {/* Antebraço subindo do cotovelo */}
          <rect
            x="155"
            y="68"
            width="18"
            height="54"
            rx="9"
            fill={config.topStyle === 'hoodie' ? outfit.hex : skin.hex}
            stroke={config.topStyle === 'hoodie' ? outfitStroke : skinStroke}
            strokeWidth={config.topStyle === 'hoodie' ? outfitStrokeWidth : skinStrokeWidth}
          />
          {/* Mão fechada arredondada */}
          <rect
            x="152"
            y="58"
            width="24"
            height="21"
            rx="9"
            fill={skin.hex}
            stroke={skin.needsDarkBorder ? '#111111' : '#111111'}
            strokeWidth={1.6}
          />
          {/* Polegar erguido fazendo "joia" */}
          <rect
            x="156"
            y="40"
            width="10"
            height="22"
            rx="5"
            fill={skin.hex}
            stroke="#111111"
            strokeWidth={1.6}
          />
        </motion.g>
      ) : null}

      {/* Detalhes mínimos do moletom */}
      {config.topStyle === 'hoodie' ? (
        <g>
          <rect
            x="82"
            y="142"
            width="36"
            height="17"
            rx="7"
            fill={outfit.textColor}
            fillOpacity={0.14}
          />
          <line
            x1="93"
            y1="103"
            x2="93"
            y2="120"
            stroke={outfit.textColor}
            strokeOpacity={0.45}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <line
            x1="107"
            y1="103"
            x2="107"
            y2="120"
            stroke={outfit.textColor}
            strokeOpacity={0.45}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </g>
      ) : null}

      {/* Pernas em cápsula */}
      <rect
        x="75"
        y="174"
        width="19"
        height="72"
        rx="9.5"
        fill={skin.hex}
        stroke={skinStroke}
        strokeWidth={skinStrokeWidth}
      />
      <rect
        x="106"
        y="174"
        width="19"
        height="72"
        rx="9.5"
        fill={skin.hex}
        stroke={skinStroke}
        strokeWidth={skinStrokeWidth}
      />

      {/* Short ou calça */}
      {config.bottomStyle === 'shorts' ? (
        <g fill="#18181B">
          <rect x="70" y="166" width="60" height="22" rx="9" />
          <rect x="72" y="172" width="24" height="34" rx="10" />
          <rect x="104" y="172" width="24" height="34" rx="10" />
        </g>
      ) : (
        <g fill="#18181B">
          <rect x="70" y="166" width="60" height="22" rx="9" />
          <rect x="73" y="172" width="23" height="68" rx="11" />
          <rect x="104" y="172" width="23" height="68" rx="11" />
        </g>
      )}

      {/* Tênis minimalista */}
      {config.shoeStyle === 'runner' ? (
        <g>
          <rect
            x="66"
            y="242"
            width="30"
            height="14"
            rx="7"
            fill={outfit.hex}
            stroke={outfitStroke}
            strokeWidth={outfitStrokeWidth || 1.5}
          />
          <rect
            x="104"
            y="242"
            width="30"
            height="14"
            rx="7"
            fill={outfit.hex}
            stroke={outfitStroke}
            strokeWidth={outfitStrokeWidth || 1.5}
          />
          <rect x="66" y="252" width="30" height="4.5" rx="2.2" fill="#111111" />
          <rect x="104" y="252" width="30" height="4.5" rx="2.2" fill="#111111" />
        </g>
      ) : config.shoeStyle === 'high' ? (
        <g>
          <rect
            x="70"
            y="233"
            width="26"
            height="23"
            rx="7"
            fill={hair.hex}
            stroke={hairStroke}
            strokeWidth={hairStrokeWidth || 1.5}
          />
          <rect
            x="104"
            y="233"
            width="26"
            height="23"
            rx="7"
            fill={hair.hex}
            stroke={hairStroke}
            strokeWidth={hairStrokeWidth || 1.5}
          />
          <rect x="68" y="252" width="29" height="4.5" rx="2.2" fill="#111111" />
          <rect x="103" y="252" width="29" height="4.5" rx="2.2" fill="#111111" />
        </g>
      ) : (
        <g fill="#111111">
          <rect x="68" y="244" width="28" height="12" rx="6" />
          <rect x="104" y="244" width="28" height="12" rx="6" />
        </g>
      )}
    </svg>
  );
}
