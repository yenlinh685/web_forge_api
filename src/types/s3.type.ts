export const S3_FOLDERS = ['avatars', 'courses', 'lessons', 'blogs', 'comments'] as const
export const S3_CONTENT_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/jpg',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
] as const

export type S3Folder = (typeof S3_FOLDERS)[number]
export type S3ContentType = (typeof S3_CONTENT_TYPES)[number]
