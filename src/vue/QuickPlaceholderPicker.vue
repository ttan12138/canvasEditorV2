<template>
  <div ref="host" class="cc-quick-placeholder-picker" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createQuickPlaceholderPicker } from '../components/dialog/Dialog'

interface IOption {
  label: string
  value: string
  group?: string
}

const props = defineProps<{
  modelValue: string
  groups?: IOption[]
  currentPlaceholders?: string[]
  mode?: 'appendList' | 'replace'
  placeholder?: string
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
}>()

const host = ref<HTMLElement | null>(null)
let picker: ReturnType<typeof createQuickPlaceholderPicker> | null = null

onMounted(() => {
  picker = createQuickPlaceholderPicker({
    value: props.modelValue,
    placeholder: props.placeholder,
    groups: props.groups,
    currentPlaceholders: props.currentPlaceholders,
    mode: props.mode ?? 'appendList',
    onChange: value => emit('update:modelValue', value)
  })
  host.value?.append(picker.el)
})

watch(
  () => props.modelValue,
  value => {
    if (picker && picker.input.value !== value) picker.input.value = value
  }
)

watch(
  () => props.groups,
  groups => {
    if (!picker) return
    const nextValue = picker.input.value
    const next = createQuickPlaceholderPicker({
      value: nextValue,
      placeholder: props.placeholder,
      groups,
      currentPlaceholders: props.currentPlaceholders,
      mode: props.mode ?? 'appendList',
      onChange: value => emit('update:modelValue', value)
    })
    picker.destroy()
    picker.el.replaceWith(next.el)
    picker = next
  }
)

onBeforeUnmount(() => picker?.destroy())
</script>
