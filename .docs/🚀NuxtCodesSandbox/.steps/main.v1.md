좋습니다! 아주 흥미진진한 도전이 시작되었네요. Nuxt 3와 Nuxt UI 기반의 새 프로젝트가 준비되었다면, 이제 실시간 코드 에디터를 붙이고 문자열 코드를 실제 컴포넌트로 바꾸는 핵심 뼈대를 만들어볼 차례입니다.

가장 단순하면서도 확실하게 동작하는 **1단계 프로토타입**을 목표로 가보겠습니다.

브라우저에서 Vue 컴포넌트를 실시간으로 컴파일해 주는 `@vue/compiler-sfc` 패키지를 활용하는 방식입니다.

---

## 🛠️ Step 1: 필요한 패키지 설치

먼저 터미널을 열고, 브라우저 환경에서 Vue 컴포넌트를 해석해 줄 compiler 패키지를 설치해 줍니다.
(에디터는 우선 가장 심플하게 기본 `<textarea>`나 Nuxt UI의 `<UTextarea>`로 시작하고, 이게 잘 돌아가면 나중에 Monaco Editor로 업그레이드하겠습니다.)

```bash
pnpm add @vue/compiler-sfc

❌npm i @vue/compiler-sfc

```

---

## 🏗️ Step 2: 핵심 컴파일러 유틸 작성

사용자가 입력한 `<template>`과 `<script>` 형태의 문자열을 Vue가 이해할 수 있는 자바스크립트 객체로 변환해 주는 함수를 만들 것입니다.

`utils/compiler.ts` 파일을 만들고 아래 코드를 넣어주세요.

```typescript
import { parse, compileTemplate, compileScript } from '@vue/compiler-sfc'

export function compileCode(source: string) {
  try {
    // 1. SFC(Single File Component) 파싱
    const { descriptor } = parse(source)
    const id = 'sandbox-component'

    // 2. 스크립트 컴파일 (setup 스크립트 지원)
    let scriptResult = {}
    if (descriptor.script || descriptor.scriptSetup) {
      const compiledScript = compileScript(descriptor, { id })
      // 브라우저 환경에서 실행 가능한 객체 형태로 간단히 변환 (ESM 평가)
      // 실제 프로덕션에서는 Babel이나 에디터 바인딩을 정교하게 처리해야 하지만, 
      // 단순 렌더링을 위해 기본 객체 형태로 우선 처리합니다.
      const cleanedContent = compiledScript.content
        .replace(/export default/, 'return')
        .replace(/import .* from .*/g, '') // 외부 임포트 임시 제거
      
      scriptResult = new Function(cleanedContent)() || {}
    }

    // 3. 템플릿 컴파일
    if (descriptor.template) {
      const compiledTemplate = compileTemplate({
        source: descriptor.template.content,
        filename: 'sandbox.vue',
        id,
        scoped: false
      })

      // 컴파일된 render 함수를 자바스크립트 함수로 변환
      const renderFn = new Function('Vue', `${compiledTemplate.code}; return render;`)
      
      // Vue의 글로벌 Context를 주입받아 render 함수 바인딩
      // Nuxt UI 컴포넌트들을 런타임에 해석하기 위해 resolveComponent가 필요함
      const runtimeRender = renderFn(require('vue')) 

      return {
        ...scriptResult,
        render: runtimeRender
      }
    }
    
    return null
  } catch (error) {
    console.error('컴파일 에러:', error)
    return null
  }
}

```

> ⚠️ **잠깐! 브라우저 런타임 컴파일의 한계와 대안**
> 사실 브라우저에서 `@vue/compiler-sfc`를 돌려 템플릿과 스크립트를 완벽하게 병합하는 것은 세팅이 꽤 까다롭습니다.
> **만약 위 코드가 너무 복잡하거나 세팅 중 에러가 난다면**, 1단계에서는 오직 `<template>` 안의 내용(Nuxt UI 태그들)만 다루는 **훨씬 간단한 대안**으로 선회하는 것이 좋습니다. 아래 Step 3에서 그 '쉬운 지름길'을 먼저 보여드릴게요!

---

## 🎨 Step 3: 플레이그라운드 페이지 구현 (`app.vue`)

더 직관적이고 에러가 적은 **"템플릿 전용 실시간 렌더러"** 방식으로 메인 화면을 구성해 보겠습니다. 이 방식은 사용자가 오직 Nuxt UI 마크업만 입력하고, 그걸 실시간으로 프리뷰에 꽂아주는 방식입니다.

`app.vue` 코드를 다음과 같이 통째로 덮어씌워 보세요. Vue 3의 핵심 기능인 `h()`(가상돔 생성 함수)와 `compile()`을 활용하는 방식입니다.

```vue
<script setup>
import { ref, watch, shallowRef, compile, h, resolveComponent } from 'vue'

// 1. 사용자가 실시간으로 수정할 초기 코드 (Nuxt UI 컴포넌트 포함)
const userCode = ref(`<UCard class="w-96">
  <template #header>
    <h3 class="text-lg font-bold text-primary">✨ 낭만 플레이그라운드</h3>
  </template>
  
  <p class="mb-4 text-gray-600 dark:text-gray-400">
    여기에 코드를 작성하면 실시간으로 우측에 반영됩니다!
  </p>
  
  <div class="flex gap-2">
    <UButton color="primary" icon="i-heroicons-rocket-launch">작동 확인</UButton>
    <UButton color="gray" variant="ghost">취소</UButton>
  </div>
</UCard>`)

// 2. 동적으로 렌더링될 컴포넌트를 담을 그릇
const DynamicComponent = shallowRef(null)
const errorMessage = ref('')

// 3. 문자열 코드를 Vue 컴포넌트로 실시간 변환하는 함수
const updatePreview = () => {
  try {
    errorMessage.value = ''
    
    // 입력된 문자열을 실시간 컴파일하여 render 함수 추출
    const renderFn = compile(userCode.value)

    // 동적 컴포넌트 정의
    DynamicComponent.value = {
      render() {
        // 컴파일된 render 함수를 실행하되, Nuxt UI 컴포넌트들을 인식할 수 있도록 context 바인딩
        return renderFn(this)
      }
    }
  } catch (err) {
    // 사용자가 타이핑 중 코드가 깨졌을 때 에러 표시
    errorMessage.value = err.message
  }
}

// 값이 바뀔 때마다 렌더링 업데이트 (디바운스를 주면 더 좋습니다)
watch(userCode, updatePreview, { immediate: true })
</script>

<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
    <!-- 상단 네비게이션 바 -->
    <header class="border-b border-gray-200 dark:border-gray-800 p-4 bg-white dark:bg-gray-950 flex justify-between items-center">
      <h1 class="text-xl font-bold flex items-center gap-2 text-primary">
        <UIcon name="i-heroicons-code-bracket-square" />
        Nuxt UI Live Sandbox
      </h1>
      <UButton color="gray" variant="ghost" icon="i-heroicons-moon" @click="$colorMode.preference = $colorMode.value === 'dark' ? 'light' : 'dark'" />
    </header>

    <!-- 메인 워크스페이스 -->
    <main class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
      <!-- 왼쪽: 에디터 영역 -->
      <div class="flex flex-col h-full gap-2">
        <span class="text-sm font-medium text-gray-500">CODE EDITOR</span>
        <UTextarea
          v-model="userCode"
          :rows="25"
          font-class="font-mono text-sm"
          autofocus
          placeholder="Vue/Nuxt UI 코드를 입력하세요..."
          :status="errorMessage ? 'error' : 'success'"
          class="flex-1 shadow-inner"
        />
        <!-- 에러 메시지 출력 -->
        <p v-if="errorMessage" class="text-xs text-red-500 font-mono bg-red-50 dark:bg-red-950/30 p-2 rounded border border-red-200 dark:border-red-900">
          {{ errorMessage }}
        </p>
      </div>

      <!-- 오른쪽: 실시간 프리뷰 영역 -->
      <div class="flex flex-col h-full gap-2">
        <span class="text-sm font-medium text-gray-500">LIVE PREVIEW</span>
        <div class="flex-1 border border-gray-200 dark:border-gray-800 rounded-lg p-6 bg-white dark:bg-gray-950 flex items-center justify-center overflow-auto shadow-sm relative checkerboard">
          <!-- 동적 컴포넌트가 마운트되는 시점 -->
          <component :is="DynamicComponent" v-if="DynamicComponent" />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* 격자 배경 효과 (선택사항) */
.checkerboard {
  background-image: radial-gradient(auth);
  background-size: 20px 20px;
}
</style>

```

---

## 🏃‍♂️ Step 4: 실행 및 확인

코드를 다 적으셨다면 로컬 서버를 띄워보세요!

```bash
npm run dev

```

화면이 열리면 왼쪽 에디터 창에 적힌 `<UCard>`와 `<UButton>`이 **오른쪽 화면에 진짜 Nuxt UI 컴포넌트로 렌더링되어 나타나는지** 확인해 보세요.

왼쪽 에디터에서 `color="primary"`를 `color="red"`나 `color="black"`으로 실시간 수정했을 때 우측 버튼 색상이 곧바로 바뀐다면 **성공**입니다!

---

### ❓ 만약 에러가 난다면? (Nuxt 3 런타임 컴파일러 설정)

혹시 브라우저 콘솔에 `Component 제공 안 됨` 혹은 `compile is not a function` 같은 빌드타임 에러가 난다면, Nuxt가 클라이언트 사이드 컴파일러(vue/dist/vue.esm-browser.js)를 참조하도록 설정을 살짝 도와줘야 할 수 있습니다.

우선 위의 `app.vue`를 그대로 실행해 보시고, 화면이 어떻게 뜨는지 혹은 어떤 에러가 콘솔에 찍히는지 알려주세요. 그 상태를 보고 다음 단계(Monaco Editor 탑재 및 스크립트 결합)로 고도화해 나갑시다!