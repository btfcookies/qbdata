// Keep in step with the check constraints in supabase/schema.sql.
export const LEVELS = {
  'middle-school': 'Middle School',
  'high-school': 'High School',
  college: 'College',
} as const

export const CATEGORIES = {
  literature: 'Literature',
  history: 'History',
  science: 'Science',
  'fine-arts': 'Fine Arts',
  religion: 'Religion',
  mythology: 'Mythology',
  philosophy: 'Philosophy',
  'social-science': 'Social Science',
  geography: 'Geography',
  'current-events': 'Current Events',
  'pop-culture': 'Pop Culture',
} as const

export type Level = keyof typeof LEVELS
export type Category = keyof typeof CATEGORIES

export const isLevel = (value: unknown): value is Level => typeof value === 'string' && Object.hasOwn(LEVELS, value)
export const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && Object.hasOwn(CATEGORIES, value)
