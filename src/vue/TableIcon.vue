<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{ name: string; size?: number }>(), {
  size: 18
})

const ICON_MODULES = import.meta.glob('../editor/assets/images/table/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>

const html = computed(
  () => ICON_MODULES[`../editor/assets/images/table/${props.name}.svg`] || ''
)
</script>

<template>
  <span
    class="ce-table-icon"
    :style="{ width: `${props.size}px`, height: `${props.size}px` }"
    v-html="html"
  />
</template>

<style scoped>
.ce-table-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.ce-table-icon :deep(svg) {
  width: 100%;
  height: 100%;
  display: block;
}

/* 填充型图标继承文字色；描边型图标（正/反斜线）保留 fill="none" 并继承描边色 */
.ce-table-icon :deep(path:not([fill='none'])) {
  fill: currentColor;
}

.ce-table-icon :deep(path[stroke]) {
  stroke: currentColor;
}
</style>
