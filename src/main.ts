import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import Editor from './views/Editor.vue'
import Play from './views/Play.vue'
import Studio from './views/Studio.vue'
import '@fontsource/archivo-black/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles.css'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/projects' },
    { path: '/projects', component: Studio, props: { page: 'projects' } },
    { path: '/projects/:id/board', component: Editor },
    ...['rules', 'components', 'analysis', 'export'].map(page => ({
      path: '/projects/:id/' + page, component: Studio, props: { page },
    })),
    { path: '/tests/:testId', component: Play },
  ],
})
createApp(App).use(createPinia()).use(router).mount('#app')
