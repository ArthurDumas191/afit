# afit

MVP minimalista, mobile-first e **local-first** para registrar treinos por áudio (ou texto/manual), salvar com título livre e comparar facilmente com seus últimos treinos.

> **Aviso:** o afit é informativo e não substitui orientação médica, fisioterapêutica ou de profissional de educação física.

## Fluxos principais

1. **Início:** `afit` + `outros`, boneco SVG vertical (`200×280`, sem rosto) definindo as cores dinâmicas (`--color-outfit` e `--color-hair` com contraste automático), saudação estática `"olá, {nome}" / "bora {palavra}"`, botão principal **`Gravar treino`** e 3 atalhos de histórico (`Força`, `Cardio`, `Mobilidade`).
2. **Gravar e Revisar (`tudo anotadinho`):** ditado nativo em `pt-BR` (`SpeechRecognition`) com transcrição ao vivo editável, 3 exemplos clicáveis e opção **`Registrar manual`**. Peso é sempre **TOTAL** por padrão (soma barra + anilhas quando explícito), aceita qualquer nome livre de exercício e já mostra comparação ao vivo.
3. **Histórico:** lista cronológica filtrável (`Ver todos`, `Força`, `Cardio`, `Mobilidade`) com detalhe, edição e exclusão.
4. **Comparação por exercício:** linha do tempo cruzando qualquer título livre (ex.: `Full Body Costas` vs. `Full Body Peito`) e agrupando aliases simples (`supino` ↔ `Supino reto`, `bike` ↔ `Bicicleta ergométrica`):
   - **Mais peso:** badge verde (`▲ +X kg`, `#15803D` / `#DCFCE7`)
   - **Menos peso:** badge âmbar (`▼ -X kg`, `#B45309` / `#FEF3C7`)
   - **Igual, primeira vez ou peso corporal:** sem badge.

## Comandos

```bash
npm install
npm run dev         # Servidor de desenvolvimento
npm test            # Testes unitários (normalize, workoutParser, comparison)
npm run typecheck   # tsc --noEmit
npm run build       # tsc -b && vite build
```
