# afit

App minimalista (PWA) para registrar e organizar meus treinos falando — sem precisar digitar série por série depois da academia.

## Por que eu fiz isso

Eu sempre sofria para manter meus treinos organizados direito: esquecia carga da semana anterior, largava anotação solta no celular ou acabava nem registrando. O que eu queria era simples: terminar o treino, falar o que fiz em poucos segundos e já ficar tudo estruturado.

Aproveitei essa dor real para aprender duas coisas na prática:

- **Desenvolvimento agêntico:** conduzir agentes de código de ponta a ponta — definindo regras, arquitetura, revisão de segurança, testes e resolvendo os bugs que apareceram de verdade em produção.
- **IA direto no produto:** integrar uma API de IA (Gemini) como fluxo nativo do aplicativo, em vez de depender de um chat externo para organizar os dados.

## Capturas

<p align="center">
  <img src="docs/tela-inicio.jpg" width="260" alt="Tela inicial do afit com boneco minimalista, saudação, botão Gravar treino e atalhos Força, Cardio, Mobilidade e Histórico" />
  &nbsp;&nbsp;
  <img src="docs/revisao-treino.jpg" width="260" alt="Tela de revisão tudo anotadinho mostrando o treino Full Body Peito organizado com exercícios, cargas e repetições" />
</p>

<p align="center">
  <sub>À esquerda: tela inicial com o boneco customizável e o botão de gravar. À direita: revisão ("tudo anotadinho") pronta para ajustar e salvar depois do áudio.</sub>
</p>

## Como funciona na prática

- Gravação de áudio direto no celular (iOS/Safari, usando `audio/mp4`) ou desktop (`MediaRecorder` com detecção dinâmica de `mimeType` e limite de 2 minutos), enviada para a função serverless `api/parse-workout.ts`, que chama a API REST do Gemini e devolve o treino estruturado e validado com Zod.
- Fila de fallback entre modelos (`GEMINI_MODEL`, `gemini-3.1-flash-lite` e `gemini-3.6-flash`) se algum cair por demanda alta (`503` / `429`), mantendo o áudio salvo em memória para tentar de novo — mais opção de entrada em texto com parser determinístico local (`src/engine/workoutParser.ts`).
- Regra de peso total único por exercício em séries retas (somando barra + anilhas quando falo a conta explicitamente), suporte a peso corporal, cardio e mobilidade, e comparação direta com a última vez que fiz aquele mesmo exercício.
- Dados salvos no próprio aparelho (`IndexedDB`, com fallback para `localStorage` e backup em JSON), visual limpo com cores dinâmicas vindas do boneco e uma medalha de ouro simples quando registro alguma atividade no dia.
- Ícones e manifesto PWA (`public/manifest.webmanifest` e `apple-touch-icon.png`) pensados para instalar na Tela de Início do iPhone.
- Chave da API (`GEMINI_API_KEY`) e PIN de acesso (`APP_PIN`) isolados no servidor com comparação segura via `crypto.timingSafeEqual` para proteger minha cota gratuita.

## O que aprendi colocando no ar

- **Imports ESM nas funções serverless da Vercel:** em projetos com `"type": "module"`, importar arquivos relativos sem extensão a partir de `api/parse-workout.ts` derrubava a função com `ERR_MODULE_NOT_FOUND`. Deixar a rota autocontida (importando apenas `node:crypto` e `zod`) resolveu na hora.
- **Rewrite do `vercel.json` e erros mascarados:** um rewrite genérico para `/index.html` pode interceptar `/api/` e arquivos de ícone/manifesto, devolvendo HTML em vez de JSON. Excluir `/api/`, ícones e manifesto no `vercel.json` e diferenciar `404`, `401`, `429`, `500` e `502` no cliente parou de esconder erros reais atrás de uma mensagem genérica.
- **Picos de demanda e verificação antes do deploy:** modelos leves sofrem picos de `503`/`429`, então precisei criar timeout por tentativa, fila de fallback e botão de tentar novamente sem perder o áudio. Rodar `npm test`, `npm run typecheck` (incluindo `tsconfig.api.json`) e `npm run build` antes de cada push evitou quebrar produção por bobeira.

## Stack

Dependências presentes no `package.json`:

- **Interface:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4 (`@tailwindcss/vite`), Framer Motion, Lucide React (Recharts também está instalado no `package.json`, legado da versão inicial antes da simplificação do MVP).
- **Validação e testes:** Zod e Vitest.
- **Back-end / IA:** Vercel Serverless Functions (`api/parse-workout.ts`) + Gemini REST API (`generateContent` com `responseMimeType: "application/json"`).

## Rodar localmente e deploy

- Interface, histórico e registro em texto: `npm install` e `npm run dev`.
- Transcrição por voz com IA: precisa de deploy na Vercel com `GEMINI_API_KEY`, `GEMINI_MODEL` e `APP_PIN` configurados (ver `.env.example`). O link publicado exige o `APP_PIN` para evitar uso indevido da minha cota gratuita.
- Testes e checagens: `npm test`, `npm run typecheck`, `npx tsc -p tsconfig.api.json --noEmit` e `npm run build`.

> O afit é uma ferramenta pessoal e informativa — não substitui orientação médica, fisioterapêutica ou de profissional de educação física.
