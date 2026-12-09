import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'

import MessageBubble from './MessageBubble.vue'

describe('MessageBubble', () => {
  it('renders assistant markdown', () => {
    const wrapper = shallowMount(MessageBubble, {
      props: { message: { role: 'assistant', content: '**粗体**与 [链接](https://a.test)' } },
    })
    const html = wrapper.find('.md-content').html()
    expect(html).toContain('<strong>粗体</strong>')
    expect(html).toContain('href="https://a.test"')
  })

  it('shows streaming cursor', () => {
    const wrapper = shallowMount(MessageBubble, {
      props: { message: { role: 'assistant', content: '内容', streaming: true } },
    })
    expect(wrapper.find('.cursor').exists()).toBe(true)
  })

  it('renders user attachment and content', () => {
    const wrapper = shallowMount(MessageBubble, {
      props: {
        message: {
          role: 'user',
          content: '请解析',
          metadata: { file_name: '清单.xlsx' },
        },
      },
    })
    expect(wrapper.text()).toContain('清单.xlsx')
    expect(wrapper.text()).toContain('请解析')
    expect(wrapper.find('.md-content').exists()).toBe(false)
  })
})
