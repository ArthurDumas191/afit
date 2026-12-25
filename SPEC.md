# SPEC — afit (Decisões Arquiteturais)

Documento vivo para orientar o Ciclo 1 (atual) e as extensões planejadas para os Ciclos 2 e 3.

---

## 1. Resumo do Ciclo 1 (Base Local-First + Minimalismo Extremo)

### 1.1 Identidade Visual
- **Marca:** `afit` (sempre em minúsculo na interface).
- **Superfícies:** fundo global e todos os cards em branco puro (`#FFFFFF`).
- **Fontes (Google Fonts):**
  - Display / wordmark `afit` / saudação / títulos: **Outfit** (`600`, `700`, `800`).
  - UI / botões / números / gráficos: **Plus Jakarta Sans** (`500`, `600`, `700`, `800`) com `tabular-nums`.
- **Estrutura:** layout mobile-first `max-w-md` centralizado no desktop, bordas sutis (`#EAEAEA` / `#111111`), cantos arredondados suaves, sombras mínimas ou nulas.
- **Cores Dinâmicas:** vêm exclusivamente do boneco customizável:
  - `--color-outfit` (roupa) e `--color-outfit-text-on-white` (texto seguro sobre `#FFFFFF`)
  - `--color-hair` (cabelo) e `--color-hair-text-on-white`
- **Contraste automático (`src/engine/contrast.ts`):**
  - Calcula luminância relativa WCAG, define texto `#111111` ou `#FFFFFF` sobre fundos coloridos e aplica borda `#111111` quando a cor escolhida é muito clara (luminância ≥ `0.72`).

### 1.2 Separação Estrita `src/engine/` vs. `src/ai/`
- **`src/engine/`:** funções puras e determinísticas, sem I/O, sem rede e sem prompts. Cobertura unitária com Vitest (`normalize`, `metrics`, `progression`, `sciencePlanner`, `scheduler`).
- **`src/ai/`:** fronteira isolada para transcrição/extração. No Ciclo 1 opera apenas com `mockPipeline.ts`, processando 3 transcrições simuladas e normalizando nomes via `src/engine/normalize.ts`.
- **Invariante:** nenhuma regra matemática (e1RM, tonelagem, volume fracionado, progressão, platô, deload, interferência cardio/pernas) pode residir em `src/ai/` ou em prompts.

### 1.3 Schemas e Tipos Únicos
- `src/schemas/domain.ts`, `src/schemas/audioDraft.ts` e `src/schemas/backup.ts` concentram os contratos Zod.
- `src/types/domain.ts` **apenas** deriva e reexporta tipos via `z.infer`.

### 1.4 Datas Locais
- Todos os registros de sessão, peso, cintura, cardio, mobilidade e heatmap usam string local `YYYY-MM-DD` via `src/engine/date.ts` — nunca `new Date().toISOString().slice(0, 10)` para datas de negócio.

### 1.5 Calistenia e Peso Corporal (`externalLoadKg = 0`)
- Exercícios marcados com `isBodyweight: true` possuem `bodyweightFactor`.
- `cargaEfetiva = pesoCorporalKg * bodyweightFactor + externalLoadKg`.
- Isso garante que flexões, barras fixas, paralelas e agachamentos livres sem lastro tenham tonelagem efetiva e `e1RM` coerentes e não zerados, mantendo transparência entre carga externa e efetiva.

### 1.6 Persistência Local-First
- **IndexedDB** (`src/storage/indexedDb.ts`) armazena `profile`, `plan`, `sessions`, `bodyMetrics`, `rotation` e `avatar` (com fallback transparente para `localStorage` se IndexedDB falhar).
- **`localStorage`** (`src/storage/preferences.ts`) guarda flags leves de sessão/UI.
- **Backup:** export/import JSON versionado (`schemaVersion: 1`) e CSV (séries + métricas corporais) validados por Zod.
- **Modo Demo Zero-Config:** sem dados do usuário, o app carrega 8 semanas sintéticas + 3 transcrições simuladas automaticamente.

### 1.7 Navegação Principal (Ultra-Enxuta, `max-w-md`)
- **Tela inicial:** apenas topo discreto (`afit` + botão sutil `outros`), boneco SVG `200×280` centralizado, saudação estática sorteada 1× por sessão (`"olá, {nome}"` / `"bora {palavra}"` de `src/data/greetings.ts`), 3 botões minimalistas em linha (`Força`, `Cardio`, `Mobilidade`) e botão circular de áudio (`gravar`) ancorado na base.
- **Telas internas:** sempre `max-w-md`, botão voltar (`←`), botão `?` sob demanda para os cards **"Por quê?"**, abas curtas em pílula e no máximo 1 foco principal por tela.
- **Cardio com Bike:** inclui `bike_indoor` e `bike_outdoor` além de corrida/caminhada/intervalado; pedais longos (`>= 60 min`) ou intervalados perto de pernas pesadas geram alerta de interferência.

### 1.8 Boneco Minimalista Base (Ciclo 1)
- Componente SVG 2D modular (`viewBox="0 0 200 280"`, `preserveAspectRatio="xMidYMid meet"`, contêiner `aspect-[5/7] shrink-0`), arredondado em formas cápsula e **sem rosto**.
- Customização imediata:
  - Cabelo: `bald`, `short`, `curly`, `bun`, `cap` + `--color-hair`.
  - Roupa: topo (`tshirt` / `tank` / `hoodie`) + inferior (`shorts` / `pants`) + tênis (`minimal` / `runner` / `high`) + `--color-outfit`.
  - Pele: tons neutros/naturais + opção monocromática.

---

## 2. Extensão Planejada — Ciclo 2: Máquina de Poses e Reações do Boneco

No Ciclo 2, o boneco deixará de ser apenas estático no topo e passará a refletir o estado real de treino calculado de forma determinística em `src/engine/avatarState.ts`:

```ts
export type AvatarMoodState =
  | 'strength'       // Última ou próxima sessão prioritária é força
  | 'running'        // Sessão de cardio/corrida recente ou agendada hoje
  | 'mobility'       // Sessão de mobilidade/alongamento/core ativa ou recomendada
  | 'planned_rest'   // Dia de descanso previsto no plano/rotação
  | 'overdue'        // Sem treino acima do intervalo esperado da rotação
  | 'pain'           // Alerta ativo de dor articular (severity >= 2)
  | 'idle';          // Estado neutro padrão

export interface AvatarStateResult {
  state: AvatarMoodState;
  reason: string;
  accentHint?: 'outfit' | 'hair' | 'neutral';
  suggestedAction?: string;
}

export function getAvatarState(input: {
  today: string;
  sessions: WorkoutSession[];
  plan: TrainingPlan | null;
  rotation: RotationState;
  activeAlerts: ProgressionAlert[];
}): AvatarStateResult;
```

Diretrizes previstas para o Ciclo 2:
- **Prioridade determinística:** `pain` > `running` / `strength` / `mobility` (se feito ou pendente hoje) > `overdue` > `planned_rest` > `idle`.
- **Animações SVG respeitando `prefers-reduced-motion`:** micro-poses sutis e limpas (sem poluição visual, mantendo ausência de rosto):
  - `strength`: barra ou halter minimalista lateral + leve postura firme.
  - `running`: inclinação dinâmica suave e movimento de braços/pernas.
  - `mobility`: braços elevados em alongamento + respiração lenta (scale/opacity).
  - `planned_rest`: postura relaxada com pequeno ícone de pausa/recuperação.
  - `overdue`: postura neutra levemente inclinada + badge discreto de retomada.
  - `pain`: marcador visual discreto próximo à articulação afetada + atalho para substituição.
- **Regras:** nenhuma pose usa cores fixas fora de `--color-outfit`, `--color-hair`, `#FFFFFF`, `#111111` e cinzas neutros.

---

## 3. Extensão Planejada — Ciclo 3: Pipeline Real de Áudio e IA

Substituição transparente de `src/ai/mockPipeline.ts` por provedores reais sem alterar `src/engine/` nem os contratos de UI:

1. **Captura / Upload local:** gravação no navegador (`MediaRecorder`, `.webm`/`.ogg`/`.m4a`) ou upload manual sem persistir áudios sensíveis no repositório (`.gitignore` já bloqueia `uploads/`, `*.ogg`, `*.m4a`, `*.mp3`, `*.wav`).
2. **Transcrição (`AudioTranscriptionProvider`):** envio para endpoint backend/proxy seguro (nunca expor API key no cliente) retornando `transcript` + confiança opcional.
3. **Extração estruturada (`WorkoutExtractionProvider`):** prompt enxuto que **somente** extrai fatos falados (data, tipo de sessão, exercícios citados, séries, reps, carga, RIR, cardio, mobilidade, relatos de dor) em JSON aderente ao `audioDraftSchema` (Zod).
4. **Normalização determinística:** `src/engine/normalize.ts` mapeia termos coloquiais ("supinão", "barra fixa", "agacho") para `exerciseId` da biblioteca, marcando itens ambíguos para revisão.
5. **Revisão humana obrigatória:** o usuário confere, edita séries/exercícios/cargas e aprova antes de gravar no IndexedDB.
6. **Privacidade:** permitir modo "apenas transcrição local/manual" e política explícita de não armazenar áudio bruto após confirmação.
