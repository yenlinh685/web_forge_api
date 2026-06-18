export const LESSON_TYPE = {
    VIDEO: 'VIDEO',
    CODING: 'CODING',
    QUESTION: 'QUESTION',
} as const

export type LessonType = (typeof LESSON_TYPE)[keyof typeof LESSON_TYPE]
