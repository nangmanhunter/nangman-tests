<script setup>
/*
compile
- ✨ 런타임 컴파일러 함수를 공식적으로 import 합니다.
- 경로👉\node_modules\.pnpm\vue@3.5.35_typescript@6.0.3\node_modules\vue\dist\vue.esm-bundler.js
*/
import { ref, watch, shallowRef, nextTick, resolveComponent } from 'vue'
import { compile } from 'vue/dist/vue.esm-bundler.js'

// ✨ [핵심] 브라우저 런타임용 Tailwind CSS 컴파일러 엔진 주입
useHead({
  script: [
    { src: 'https://cdn.tailwindcss.com' }
  ]
})

const userCode = ref(`<UCard class="w-96 shadow-2xl border-2 border-primary-500">
  <template #header>
    <h3 class="text-2xl font-black text-center text-transparent bg-clip-text bg-gradient-to-r from-pink-500 via-red-500 to-yellow-500">
      🔥 낭만 만개 플레이그라운드
    </h3>
  </template>
  
  <p class="mb-4 text-sm font-medium text-gray-700 bg-gray-100 p-3 rounded-lg border border-dashed border-gray-400">
    Tailwind CSS 가 실시간으로 아주 잘 먹힙니다!
  </p>
  
  <div class="flex gap-2 justify-end">
    <UButton color="primary" class="animate-bounce">바운스 버튼</UButton>
    <UButton color="gray" variant="ghost">취소</UButton>
  </div>
</UCard>`)

const DynamicComponent = shallowRef(null)
const errorMessage = ref('')

const updatePreview = () => {
  if (import.meta.server) return // 서버 사이드 렌der 튕겨내기

  try {
    errorMessage.value = ''

    // 1. 문자열을 수동으로 컴파일하여 가상돔을 만드는 render 함수를 뺍니다.
    const renderFn = compile(userCode.value)

    // 2. 가벼운 컴포넌트 컨텍스트를 만들어 바인딩합니다.
    DynamicComponent.value = {
      components: {
        UButton: resolveComponent('UButton'),
        UCard: resolveComponent('UCard'),
        UInput: resolveComponent('UInput')
      },
      render: renderFn // 컴파일된 함수를 그대로 주입
    }
  } catch (err) {
    errorMessage.value = err.message
  }
}

// 에디터 갱신 감시
// watch(userCode, () => {
//   updatePreview()
// }, { immediate: true })

// ✨ 변경 후: 0.3초 디바운스가 적용된 정석 코드
let debounceTimeout = null

watch(userCode, () => {
  // 사용자가 타이핑을 하는 중이라면, 기존에 예약된 컴파일 명령을 취소합니다.
  if (debounceTimeout) clearTimeout(debounceTimeout)

  // 사용자가 타이핑을 멈추고 0.3초(300ms)가 지나면 딱 한 번만 컴파일을 실행합니다.
  debounceTimeout = setTimeout(() => {
    updatePreview()
  }, 300)
}, { immediate: true })
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
    <header class="border-b border-gray-200 dark:border-gray-800 p-4 bg-white dark:bg-gray-950">
      <h1 class="text-xl font-bold text-primary">
        Nuxt UI Live Sandbox
      </h1>
    </header>

    <main class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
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
        <p
          v-if="errorMessage"
          class="text-xs text-red-500 font-mono p-2 bg-red-50 dark:bg-red-950/30 rounded border"
        >
          {{ errorMessage }}
        </p>
      </div>

      <div class="flex flex-col h-full gap-2">
        <span class="text-xs font-semibold text-gray-400">LIVE PREVIEW</span>
        <div class="flex-1 border border-gray-200 dark:border-gray-800 rounded-lg p-6 bg-white dark:bg-gray-950 flex items-center justify-center overflow-auto shadow-sm">
          <ClientOnly>
            <component
              :is="DynamicComponent"
              v-if="DynamicComponent"
            />
            <template #fallback>
              <p class="text-gray-400 text-sm">
                프리뷰 로딩 중...
              </p>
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
