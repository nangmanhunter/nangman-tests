좋습니다! 드디어 깡통 `<textarea>`를 버리고, 진짜 VS Code를 브라우저에 그대로 이식한 것 같은 **Monaco Editor**를 붙여볼 차례네요.

Nuxt 3/4 환경에서 Monaco Editor를 가장 쉽고 안정적으로 붙이는 방법은, Nuxt 전역 생태계에 맞춰 잘 만들어진 오픈소스 컴포넌트 라이브러리를 활용하는 것입니다.

`pnpm`을 사용하고 계시니, 가볍고 성능이 좋은 `nuxt-monaco-editor` 모듈을 사용해서 에디터를 완성해 보겠습니다.

---

## 🛠️ Step 1: Monaco Editor 모듈 설치하기

터미널을 하나 더 여시거나 개발 서버를 잠시 끄고, 아래 명령어로 Nuxt 전역 Monaco Editor 모듈을 설치해 줍니다.

```bash
pnpm add -D nuxt-monaco-editor

```

---

## 🛠️ Step 2: `nuxt.config.ts`에 모듈 등록하기

설치한 모듈을 Nuxt가 인식할 수 있도록 `modules` 배열에 추가해 줍니다. (기존에 고쳤던 `vue` 설정은 그대로 유지합니다.)

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: [
    '@nuxt/ui',
    'nuxt-monaco-editor' // ✨ Monaco 에디터 모듈 추가
  ],

  vue: {
    runtimeCompiler: true
  },

  compatibilityDate: '2026-04-03'
})

```

---

## 🛠️ Step 3: `app.vue` 코드 전면 수정 (Monaco 교체)

이제 기존의 투박한 `<textarea>`를 날려버리고, 모듈이 제공하는 `<MonacoEditor>` 컴포넌트로 교체합니다.

이 컴포넌트는 내부적으로 `v-model`을 지원하기 때문에 기존 로직을 거의 그대로 쓸 수 있으며, 테마(다크 모드 등)와 언어 하이라이팅 옵션도 간편하게 줄 수 있습니다.

```vue
<script setup>
import { ref, watch, shallowRef, resolveComponent } from 'vue'
import { compile } from 'vue/dist/vue.esm-bundler.js'

// 1. 초기 코드 템플릿
const userCode = ref(`<UCard class="w-96">
  <template #header>
    <h3 class="text-lg font-bold text-primary">✨ 낭만 플레이그라운드</h3>
  </template>
  
  <p class="mb-4 text-sm text-gray-600 dark:text-gray-400">
    코드를 수정하면 우측에 실시간으로 반영됩니다!
  </p>
  
  <div class="flex gap-2">
    <UButton color="primary">작동 확인</UButton>
    <UButton color="gray" variant="ghost">취소</UButton>
  </div>
</UCard>`)

const DynamicComponent = shallowRef(null)
const errorMessage = ref('')

// 2. 실시간 컴파일러 로직
const updatePreview = () => {
  if (import.meta.server) return

  try {
    errorMessage.value = ''
    const renderFn = compile(userCode.value)

    DynamicComponent.value = {
      components: {
        UButton: resolveComponent('UButton'),
        UCard: resolveComponent('UCard'),
        UInput: resolveComponent('UInput')
      },
      render: renderFn
    }
  } catch (err) {
    // Monaco 에디터 입력 도중 깨진 문법이 들어오면 에러 메시지 노출
    errorMessage.value = err.message
  }
}

// 코드 변경 감시 (디바운스 없이 초실시간 손맛 유지!)
watch(userCode, () => {
  updatePreview()
}, { immediate: true })
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
    <header class="border-b border-gray-200 dark:border-gray-800 p-4 bg-white dark:bg-gray-950">
      <h1 class="text-xl font-bold text-primary">Nuxt UI Monaco Sandbox</h1>
    </header>

    <main class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 min-h-[calc(100vh-70px)]">
      <div class="flex flex-col h-full gap-2">
        <span class="text-xs font-semibold text-gray-400">MONACO CODE EDITOR</span>
        
        <div class="flex-1 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden shadow-sm h-[600px]">
          <MonacoEditor
            v-model="userCode"
            lang="html"
            :options="{
              theme: 'vs-dark',
              fontSize: 14,
              tabSize: 2,
              minimap: { enabled: false },
              automaticLayout: true,
              wordWrap: 'on'
            }"
            class="h-full w-full"
          />
        </div>
        
        <p v-if="errorMessage" class="text-xs text-red-500 font-mono p-2 bg-red-50 dark:bg-red-950/30 rounded border border-red-200 dark:border-red-900">
          {{ errorMessage }}
        </p>
      </div>

      <div class="flex flex-col h-full gap-2">
        <span class="text-xs font-semibold text-gray-400">LIVE PREVIEW</span>
        <div class="flex-1 border border-gray-200 dark:border-gray-800 rounded-lg p-6 bg-white dark:bg-gray-950 flex items-center justify-center overflow-auto shadow-sm h-[600px]">
          <ClientOnly>
            <component :is="DynamicComponent" v-if="DynamicComponent" />
            <template #fallback>
              <p class="text-gray-400 text-sm">프리뷰 로딩 중...</p>
            </template>
          </ClientOnly>
        </div>
      </div>
    </main>

    <div class="hidden">
      <UButton />
      <UCard />
      <UInput />
    </div>
  </div>
</template>

```

---

## 🏃‍♂️ 실행하고 확인하기

설정과 코드 교체가 끝났다면 터미널에 다시 명령어를 입력해 서버를 켜줍니다.

```bash
pnpm dev

```

브라우저(`http://localhost:3000`)를 열어보시면, 이제 왼쪽 창에 VS Code와 똑같이 **줄 번호가 매겨지고, 태그마다 알록달록하게 컬러가 입혀진 황홀한 Monaco 에디터 창**이 나타날 겁니다!

태그 안의 글자를 수정하거나 속성을 바꿀 때마다 우측 프리뷰 창도 고급스럽게 연동될 거예요. 한번 적용해 보시고 어떤가요? 훨씬 더 개발자용 장난감(Sandbox)다워졌죠?