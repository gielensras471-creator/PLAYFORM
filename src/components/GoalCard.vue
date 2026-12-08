<script setup lang="ts">
import forest from '../../assets/source/1-190-0.svg'
import coast from '../../assets/source/1-190-1.svg'
import meadow from '../../assets/source/1-190-2.svg'
</script>
<template>
  <div class="goal-card">
    <small>G01 / PUBLIC GOAL</small>
    <div class="goal-points"><b>+3</b><small>PT / ENDGAME</small></div>
    <strong>均衡生长</strong>
    <div><img :src="forest" alt=""><img :src="coast" alt=""><img :src="meadow" alt=""></div>
    <small>自己放置的三类地形<br>各至少 2 枚 · 终局一次</small>
  </div>
</template>
