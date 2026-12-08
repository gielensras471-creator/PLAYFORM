<script setup lang="ts">
import { computed } from 'vue'
import { cells, key, position } from '../domain/hex'
import type { CellKey, Coord } from '../domain/hex'
import type { Board, Move, Piece } from '../domain/game'
import { ownerImage, tileImage } from '../assets'

const props = withDefaults(defineProps<{
  board: Board; selected?: Coord | null; legal?: Coord[]; ghost?: Piece | null
  points?: number | null; coords?: boolean; dark?: boolean; moves?: Move[]
  zoom?: number; offset?: Coord
}>(), { zoom: 1, offset: () => [0, 0], moves: () => [], legal: () => [] })
defineEmits<{ select: [at: Coord] }>()
const visible = computed(() => cells(props.board.radius))
const legalKeys = computed(() => new Set(props.legal.map(key)))
const ownership = computed(() => new Map(props.moves.map(move => [key(move.at), move.player])))
function asset(id: string) { return tileImage[id[0] as 'F' | 'C' | 'M' | 'H'] }
function transform(at: Coord) { return 'translate(' + position(at, 100 * (2 / Math.max(2, props.board.radius))).join(' ') + ')' }
function blocked(id: CellKey) { return props.board.blocked.includes(id) }
const scale = computed(() => 2 / Math.max(2, props.board.radius))
</script>

<template>
  <svg class="hex-board" :class="{ dark }" viewBox="-300 -234 600 468" aria-label="B001 六边形棋盘">
    <g :transform="'translate(' + offset.join(' ') + ') scale(' + zoom + ')'">
      <g v-for="at in visible" :key="key(at)" :transform="transform(at)">
        <g :transform="'scale(' + scale + ')'" class="hex-cell"
           :class="{ legal: legalKeys.has(key(at)), selected: selected && key(selected) === key(at), blocked: blocked(key(at)) }"
           :data-cell="key(at)" role="button" tabindex="0"
           :aria-label="key(at) + ' ' + (board.pieces[key(at)] ?? (blocked(key(at)) ? '不可用' : '空格'))"
           @click="$emit('select', at)" @keydown.enter.prevent="$emit('select', at)" @keydown.space.prevent="$emit('select', at)">
          <path class="cell-face" d="M0 -56 48 -28 48 28 0 56 -48 28 -48 -28Z"/>
          <image v-if="board.pieces[key(at)]" :href="asset(board.pieces[key(at)]!)" x="-50" y="-58" width="100" height="116" />
          <image v-else-if="ghost && selected && key(selected) === key(at)" :href="asset(ghost)" x="-50" y="-58" width="100" height="116" opacity=".68" />
          <circle v-if="legalKeys.has(key(at)) && (!selected || key(selected) !== key(at))" r="5.5" />
          <path v-if="(board.pieces[key(at)] || ghost) && selected && key(selected) === key(at)"
            class="cell-tint" aria-hidden="true" d="M0 -55 47 -28 47 28 0 55 -47 28 -47 -28Z" />
          <text v-if="coords && !board.pieces[key(at)]" y="4" text-anchor="middle">({{ key(at) }})</text>
          <text v-if="board.pieces[key(at)]" x="-34" y="38">{{ board.pieces[key(at)] }}</text>
          <image v-if="ownership.has(key(at))" :href="ownerImage[ownership.get(key(at))!]" x="22" y="18" width="26" height="28" />
          <text v-if="ownership.has(key(at))" x="35" y="34" text-anchor="middle" class="owner-letter">{{ ownership.get(key(at)) }}</text>
          <text v-if="points != null && selected && key(selected) === key(at)" class="bonus" text-anchor="middle" y="45">+{{ points }} PREVIEW</text>
          <path class="cell-focus" aria-hidden="true" d="M0 -51 44 -25 44 25 0 51 -44 25 -44 -25Z" />
        </g>
      </g>
    </g>
  </svg>
</template>
