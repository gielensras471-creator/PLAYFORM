<script setup lang="ts">
import { useStudio } from './store'
const store = useStudio()
</script>

<template>
  <div v-if="store.storageError" class="notice" role="alert">{{ store.storageError }}</div>
  <RouterView :key="$route.path" />
</template>
