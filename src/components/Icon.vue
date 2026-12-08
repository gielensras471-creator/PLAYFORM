<script setup lang="ts">
const props = defineProps<{ name: string }>()
const images = import.meta.glob('../../assets/source/icon-*.svg', { eager:true, query:'?url', import:'default' }) as Record<string,string>
</script>
<template><img class="ui-icon" :src="images['../../assets/source/icon-' + props.name + '.svg']" alt="" /></template>
