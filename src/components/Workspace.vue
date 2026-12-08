<script setup lang="ts">
import type { Version } from '../domain/game'
import { computed } from 'vue'
import { useStudio } from '../store'
import Brand from './Brand.vue'
const studio = useStudio()
const props = defineProps<{ active: string; version?: Version; name?: string; status?: string }>()
const currentTest = computed(() => Object.entries(studio.data.sessions).reverse()
  .find(([, session]) => session.game.version.projectId === props.version?.projectId)?.[0])
const navigation = [['projects', '项目库'], ['rules', '规则'], ['board', '棋盘'], ['components', '组件'],
  ['play', '试玩'], ['analysis', '分析'], ['export', '导出']]
</script>

<template>
  <header class="workspace-header">
    <Brand />
    <strong class="project-name">{{ name ?? 'ISLET.　群岛' }}</strong>
    <small>{{ version?.projectId ?? 'PF-001' }} / {{ version?.label ?? 'V0.3' }}</small>
    <span class="saved">{{ status ?? '草稿已保存' }}</span>
    <div class="header-actions"><slot /></div>
  </header>
  <nav class="workspace-nav" aria-label="项目导航">
    <RouterLink v-for="[page, label] in navigation" :key="page"
      :class="{ current: active === page }"
      :to="page === 'projects' ? '/projects' : page === 'play' && currentTest ? '/tests/' + currentTest : '/projects/' + (version?.projectId ?? 'PF-001') + '/' + (page === 'play' ? 'board' : page)">{{ label }}</RouterLink>
    <small>01 / MAKE　　02 / TEST　　03 / ITERATE</small>
  </nav>
</template>
