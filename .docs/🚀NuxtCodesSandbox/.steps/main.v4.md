어이쿠, 빌드 옵션에서 꼬이면서 노드가 감당하지 못하고 메모리 초과(JavaScript heap out of memory)로 뻗어버렸네요!

`vite.resolve.alias`에 `'vue': 'vue/dist/vue.esm-bundler.js'`를 직접 박아버리면, Nuxt의 내부 빌드 엔진(특히 Nitro 서버와 SSR 빌더)이 계속해서 서로를 참조하는 무한 루프에 빠지거나, 서버 사이드 번들링 중에 수많은 Vue 컴포넌트 복사본을 만들어내면서 4GB에 가까운 힙 메모리를 통째로 삼켜버리게 됩니다.

Nuxt 4와 Vite 7 환경에서 **메모리를 터뜨리지 않고 안전하게 런타임 컴파일러를 활성화하는 올바른 정석 방법**으로 세팅을 되돌려야 합니다.

---

## 🛠️ Step 1: `nuxt.config.ts` 원상복구 및 정석 세팅

메모리 누수를 일으킨 무거운 전체 별칭(`alias`) 설정을 제거하고, **Nuxt가 공식적으로 지원하는 `vue.runtimeCompiler: true` 설정**만 깔끔하게 남기겠습니다.

`nuxt.config.ts`를 아래처럼 깔끔하게 수정해 주세요.

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@nuxt/ui'],

  // Nuxt 공식 런타임 컴파일러 옵션만 켭니다. (이것만으로도 내부적으로 안전하게 alias가 처리됩니다)
  vue: {
    runtimeCompiler: true
  },

  compatibilityDate: '2026-04-03'
})

```

---

## 🛠️ Step 2: `app.vue` 코드 수정 (가상돔 안전 렌더링)

아까 `Vue warn`이 떴던 진짜 이유는 `template` 속성을 컴포넌트 객체에 바로 꽂았을 때 Nuxt의 특정 빌드 타임 레지스트리와 충돌해서 그렇습니다.

이번에는 에러를 원천 차단하기 위해, Vue 3가 제공하는 **공식 런타임 컴파일러 함수(`compile`)를 호출하여 `render` 함수를 직접 생성해 주입하는 방식**으로 변경하겠습니다. 메모리 오버헤드가 없고 가장 가볍습니다.

`app.vue`를 아래 코드로 통째로 교체해 주세요.

```vue
<script setup>
import { ref, watch, shallowRef, nextTick, resolveComponent } from 'vue'
// ✨ 런타임 컴파일러 함수를 공식적으로 import 합니다.
import { compile } from 'vue/dist/vue.esm-bundler.js'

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
watch(userCode, () => {
  updatePreview()
}, { immediate: true })
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
    <header class="border-b border-gray-200 dark:border-gray-800 p-4 bg-white dark:bg-gray-950">
      <h1 class="text-xl font-bold text-primary">Nuxt UI Live Sandbox</h1>
    </header>

    <main class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
      <div class="flex flex-col h-full gap-2">
        <span class="text-xs font-semibold text-gray-400">CODE EDITOR</span>
        <textarea
          v-model="userCode"
          rows="22"
          class="flex-1 p-4 font-mono text-sm rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200 focus:outline-none"
        />
        <p v-if="errorMessage" class="text-xs text-red-500 font-mono p-2 bg-red-50 dark:bg-red-950/30 rounded border">
          {{ errorMessage }}
        </p>
      </div>

      <div class="flex flex-col h-full gap-2">
        <span class="text-xs font-semibold text-gray-400">LIVE PREVIEW</span>
        <div class="flex-1 border border-gray-200 dark:border-gray-800 rounded-lg p-6 bg-white dark:bg-gray-950 flex items-center justify-center overflow-auto shadow-sm">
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

## 🏃‍♂️ Step 3: 다시 서버 켜기

전역 메모리를 갉아먹던 빌드 설정이 초기화되었으므로, 터미널에서 다시 가볍게 서버를 구동해 줍니다.

```bash
pnpm dev

```

이제 힙 메모리 아웃 경고 없이 서버가 1~2초 만에 아주 가볍게 켜질 것입니다. 브라우저로 들어가서 테스트해 보시면, 왼쪽 창에서 수정한 코드가 우측 화면에 즉각적으로 멋지게 나타날 겁니다! 확인해 보시고 정상 작동하는지 알려주세요!