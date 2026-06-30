// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    'nuxt-monaco-editor'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  // ⚠️ 브라우저 환경 런타임 컴파일러 활성화 옵션
  vue: {
    runtimeCompiler: true
  },

  routeRules: {
    '/': { prerender: true }
  },

  compatibilityDate: '2026-06-30',

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
