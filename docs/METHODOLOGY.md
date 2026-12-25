# Metodologia Científica — afit

> **Aviso:** Este documento descreve fórmulas determinísticas e consensos práticos da ciência do treinamento usados pelo afit para fins informativos e de organização. Ele não substitui orientação médica, fisioterapêutica ou de profissional de educação física.

---

## 1. Princípio de separação

Todas as métricas, regras de progressão, sugestões de volume e alertas do afit vivem em funções puras dentro de `src/engine/`. A futura camada de IA (`src/ai/`) tem apenas a responsabilidade de transformar relatos em linguagem natural em JSON validado por Zod — nenhuma fórmula matemática fica escondida em prompts.

---

## 2. Estimativa de 1RM (e1RM) — Fórmula de Epley

Para estimar a força máxima relativa a partir de séries submáximas, utilizamos a fórmula de Epley `[referência a revisar]`:

- Se `reps === 1`: `e1RM = cargaEfetiva`
- Se `reps > 1`: `e1RM = cargaEfetiva * (1 + reps / 30)`

Onde `cargaEfetiva` respeita exercícios de peso corporal (calistenia):

- **Exercício com carga externa (barra, halter, máquina, cabo):** `cargaEfetiva = cargaExternaKg`
- **Exercício de peso corporal (`isBodyweight = true`):** `cargaEfetiva = pesoCorporalKg * fatorPesoCorporal + cargaExternaKg`

**Limitações conhecidas:** a estimativa perde precisão em séries muito altas (`reps > 15`) ou muito distantes da falha (RIR alto). Por isso, o dashboard também exibe a **melhor série** e a **tonelagem** para leitura conjunta.

---

## 3. Tonelagem e tratamento de calistenia (`cargaExterna = 0 kg`)

A tonelagem de uma série é calculada como:

```text
tonelagemSerie = cargaEfetivaKg * reps
```

A tonelagem da sessão (ou de um exercício na sessão) é a soma das séries válidas (`setType !== 'warmup'`).

### Por que não usar `0 kg` direto em exercícios de peso corporal?

Se uma flexão ou barra fixa sem lastro fosse calculada com `0 kg`, sua tonelagem e seu `e1RM` apareceriam zerados, mascarando a evolução real de repetições e distorcendo comparações. O afit resolve isso explicitamente:

- Cada exercício de peso corporal na biblioteca (`src/data/exercises.ts`) possui um `bodyweightFactor` aproximado (por exemplo: flexão ≈ `0.64`, barra fixa / paralelas ≈ `0.95`, remada invertida ≈ `0.60`, agachamento livre ≈ `0.70`, afundo livre ≈ `0.65`, exercícios de core no solo ≈ `0.35`–`0.50`) `[referência a revisar]`.
- Quando `cargaExternaKg = 0`, usamos `pesoCorporalKg * bodyweightFactor` como **carga efetiva estimada**.
- Quando o praticante adiciona lastro (ex.: cinto com anilha ou mochila), somamos `cargaExternaKg` à carga efetiva corporal.
- A interface deixa claro quando o número refere-se a **carga externa** vs. **carga/tonelagem efetiva estimada** (ou exibe `+X kg` junto ao peso corporal).

Para exercícios puramente isométricos (ex.: prancha), as métricas priorizam tempo sob tensão e consistência, sem inflar `e1RM` `[referência a revisar]`.

---

## 4. Volume semanal fracionado (`primário = 1`, `secundário = 0.5`)

Em vez de contar apenas séries diretas ou dar peso igual a todo músculo recrutado, adotamos o modelo prático de **volume semanal fracionado** por grupo muscular `[referência a revisar]`:

- Cada série válida de trabalho (`working` / `top` / `backoff`, excluindo aquecimento) soma:
  - **`+1.0` série** para cada músculo **primário** do exercício.
  - **`+0.5` série** para cada músculo **secundário** do exercício.

Exemplo ilustrativo (supino reto, 4 séries válidas):
- Peitoral (primário): `+4.0`
- Tríceps (secundário): `+2.0`
- Deltóide anterior (secundário): `+2.0`

As metas semanais por músculo são ajustadas deterministicamente em `src/engine/sciencePlanner.ts` considerando:
- **Nível de treino:** iniciante, intermediário, avançado.
- **Objetivo:** hipertrofia, força, recomposição ou híbrido.
- **Tempo disponível:** dias/semana × minutos/sessão.

Em linhas gerais, o consenso prático aponta que faixas moderadas a altas de séries semanais efetivas favorecem hipertrofia quando acompanhadas de boa recuperação e proximidade adequada da falha (`RIR 1–3`) `[referência a revisar]`.

---

## 5. Progressão dupla

O afit usa **progressão dupla** como padrão para hipertrofia e recomposição (e variação conservadora para força) `[referência a revisar]`:

1. Trabalhe dentro de uma faixa de repetições definida (ex.: `8–12 reps`, `RIR 1–2`).
2. Enquanto alguma série válida estiver abaixo do teto da faixa, a meta é **subir repetições** mantendo boa técnica e o `RIR` alvo.
3. Quando **todas** as séries válidas atingirem o teto da faixa dentro do `RIR` alvo:
   - **Exercícios com carga externa:** sugerir aumento mínimo de carga (`incrementKg` do equipamento, ex.: `+2.5 kg` para barra ou `+2.0 kg` para halter/máquina) e reiniciar na base da faixa de repetições.
   - **Exercícios de peso corporal (`cargaExterna = 0 kg`):** sugerir adição de lastro leve (ex.: `+2.5 kg` quando aplicável) **ou** migração para uma variação mais desafiadora da lista de substituições.

---

## 6. Platô, alertas de dor e deload

### Platô
Um alerta de platô é disparado quando um exercício acumula **3 ou mais sessões recentes consecutivas** sem melhora de `e1RM` efetivo (tolerância `≤ 0.5%`) e sem avanço de repetições na mesma carga. Sugestões típicas: revisar recuperação/sono, ajustar faixa de reps, reduzir 1 série semanal ou trocar por equivalente biomecânico.

### Alerta de dor articular
Se o usuário registra dor/desconforto articular (`severity >= 2` em escala 0–5 ou recorrência em sessões seguidas), o motor:
- Sinaliza alerta visível no próximo treino e no card do exercício.
- Sugere substituições equivalentes com menor estresse na articulação afetada (`jointStress`).

### Deload
O protocolo de deload reduz fadiga acumulada mantendo o padrão motor e a sinalização de força `[referência a revisar]`:
- **Frequência sugerida:** a cada 4–6 semanas de acumulação intensa (ou mais cedo se houver sinais objetivos de queda de performance em múltiplos exercícios + RIR/esforço elevado).
- **Execução típica:** ~40–50% menos séries semanais (volume), mantendo técnica limpa e `RIR 3–4` (ou redução de ~10–15% na carga).

---

## 7. Espaçamento entre cardio e dias pesados de perna

O treinamento concorrente pode gerar fadiga residual e efeito de interferência quando cardio intenso (ex.: HIIT / tiros / Zona 4–5) ou volumes longos de corrida ficam muito próximos de sessões pesadas de membros inferiores `[referência a revisar]`.

Regras adotadas pelo planejador (`sciencePlanner.ts` e `scheduler.ts`):
- **Ideal:** separar cardio intenso/HIIT de dias pesados de perna por **pelo menos 24 horas** (preferencialmente em dias distintos ou janelas bem espaçadas).
- **Mesmo dia inevitável:** priorizar força antes do cardio (se o foco for força/hipertrofia) ou manter o cardio em **Zona 2 leve/moderada** e duração controlada, com intervalo entre as sessões quando possível.
- **Alerta automático:** quando uma sessão de cardio intenso (`interval`) **ou** pedal longo de bike (`>= 60 min`) é registrada no mesmo dia (`diff === 0`) ou no dia adjacente (`|diff| === 1`) de um treino pesado de pernas, o módulo de Cardio exibe um alerta claro de interferência.

---

## 8. Aquecimento dinâmico vs. alongamento estático

O afit separa explicitamente as duas práticas para evitar confusão `[referência a revisar]`:

| Momento | Prática | Objetivo | Duração típica |
| --- | --- | --- | --- |
| **Pré-treino** | Aquecimento dinâmico + séries de aproximação | Elevar temperatura corporal, lubrificação articular, ativar padrões motores e preparar o sistema nervoso sem reduzir potência | 5–10 min |
| **Pós-treino ou sessão separada** | Alongamento estático + respiração | Reduzir tensão residual, melhorar amplitude de movimento crônica e desacelerar o sistema nervoso | 5–12 min |

Alongamento estático prolongado imediatamente antes de séries pesadas de força/potência é evitado no protocolo pré-treino `[referência a revisar]`.

---

## 9. Tendência de peso e cintura (Média Móvel de 7 dias)

Oscilações diárias de peso corporal refletem água, glicogênio, sódio e conteúdo intestinal. Por isso, o afit exibe:
- **Pontos diários** (registro bruto em data local `YYYY-MM-DD`).
- **Linha de média móvel de 7 dias (MA7)** para evidenciar a tendência real.
- **Cintura (opcional)** para contextualizar recomposição corporal quando o peso na balança está estável.

---

## 10. Datas locais (`YYYY-MM-DD`)

Todos os registros de treino, pesagem, cintura e heatmap utilizam strings de data local no formato `YYYY-MM-DD`, calculadas sem conversão UTC (`toISOString`), evitando deslocamento acidental de dia em fusos horários negativos (como o Brasil, `UTC-3`).
