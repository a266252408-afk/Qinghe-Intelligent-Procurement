import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { projectsApi } from '@/api/projects'

export const useProjectStore = defineStore('project', () => {
  const projects = ref([])
  const selectedProjectId = ref(null)
  const loaded = ref(false)
  const loading = ref(false)

  const selectedProject = computed(
    () => projects.value.find((item) => item.project_id === selectedProjectId.value) ?? null,
  )

  function normalize(data) {
    return Array.isArray(data) ? data : (data?.items ?? [])
  }

  async function load(force = false) {
    if (loaded.value && !force) return projects.value
    loading.value = true
    try {
      projects.value = normalize(await projectsApi.list())
      loaded.value = true
      return projects.value
    } finally {
      loading.value = false
    }
  }

  function select(projectId) {
    selectedProjectId.value = projectId ?? null
  }

  function upsert(project) {
    projects.value = [
      project,
      ...projects.value.filter((item) => item.project_id !== project.project_id),
    ]
  }

  function remove(projectId) {
    projects.value = projects.value.filter((item) => item.project_id !== projectId)
    if (selectedProjectId.value === projectId) selectedProjectId.value = null
  }

  function reset() {
    projects.value = []
    selectedProjectId.value = null
    loaded.value = false
  }

  return {
    projects,
    selectedProjectId,
    selectedProject,
    loaded,
    loading,
    load,
    select,
    upsert,
    remove,
    reset,
  }
})
