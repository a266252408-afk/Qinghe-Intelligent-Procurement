<template>
  <div class="topbar">
    <div class="page-heading">
      <h2>{{ title }}</h2>
      <div v-if="subtitle" class="sub">{{ subtitle }}</div>
    </div>
    <div v-if="$slots.actions" class="acts">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
})
</script>

<style scoped>
.page-heading {
  min-width: 0;
}
</style>
