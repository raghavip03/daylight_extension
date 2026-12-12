import type { CategoryWeight, TaskCategory } from '../../types'

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  career: 'Career',
  college: "Master's Application",
  research: 'Research',
  learning: 'Learning',
}

export const WEIGHT_LABELS: Record<CategoryWeight, string> = {
  less: 'Less',
  normal: 'Normal',
  more: 'More',
}
