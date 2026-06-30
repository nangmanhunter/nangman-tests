import { parse, compileTemplate, compileScript } from '@vue/compiler-sfc'
// 1. 상단에 Vue 전체를 객체로 임포트합니다.
import * as Vue from 'vue'

export function compileCode(source: string) {
  try {
    const { descriptor } = parse(source)
    const id = 'sandbox-component'

    let scriptResult = {}
    if (descriptor.script || descriptor.scriptSetup) {
      const compiledScript = compileScript(descriptor, { id })
      const cleanedContent = compiledScript.content
        .replace(/export default/, 'return')
        .replace(/import .* from .*/g, '')

      scriptResult = new Function(cleanedContent)() || {}
    }

    if (descriptor.template) {
      const compiledTemplate = compileTemplate({
        source: descriptor.template.content,
        filename: 'sandbox.vue',
        id,
        scoped: false
      })

      const renderFn = new Function('Vue', `${compiledTemplate.code}; return render;`)

      // 2. require('vue') 대신 상단에서 임포트한 Vue 객체를 그대로 전달합니다.
      const runtimeRender = renderFn(Vue)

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
