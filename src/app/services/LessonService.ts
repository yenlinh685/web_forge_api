import { Op, Transaction } from 'sequelize'
import { z } from 'zod'

import { BadRequestError, ConflictError, ForBiddenError, NotFoundError, UnauthorizedError } from '../errors/errors'
import {
    Chapter,
    Course,
    LessonCoding,
    LessonCodingFile,
    LessonQuestion,
    LessonVideo,
    TestCase,
    UserCourse,
    UserLessonCode,
    UserLessonProgress,
} from '../models'
import Lesson from '../models/LessonModel'
import { createLessonSchema } from '../validators/api/lessonSchema'
import S3Service from './S3Service'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/

const isYoutubePlaylistOnlyUrl = (input: string): boolean => {
    try {
        const url = new URL(input.trim())
        if (!url.hostname.includes('youtube.com') && !url.hostname.includes('youtu.be')) return false
        const hasV = Boolean(url.searchParams.get('v'))
        return !hasV && (url.pathname.startsWith('/playlist') || url.searchParams.has('list'))
    } catch {
        return false
    }
}

const extractYoutubeVideoId = (input: string): string => {
    const trimmed = input.trim()
    if (!trimmed) return ''

    try {
        if (/^https?:\/\//i.test(trimmed)) {
            const url = new URL(trimmed)
            if (url.hostname.includes('youtu.be')) {
                const candidate = url.pathname.replace(/^\/+/, '').split('/')[0] || ''
                return YOUTUBE_ID_REGEX.test(candidate) ? candidate : ''
            }
            if (url.hostname.includes('youtube.com') || url.hostname.includes('youtube-nocookie.com')) {
                const vParam = url.searchParams.get('v')
                if (vParam && YOUTUBE_ID_REGEX.test(vParam)) return vParam

                const embedMatch = url.pathname.match(/\/(?:embed|shorts|live|v)\/([^/?#]+)/)
                if (embedMatch?.[1] && YOUTUBE_ID_REGEX.test(embedMatch[1])) return embedMatch[1]
            }
            return ''
        }
    } catch {
        return ''
    }

    return YOUTUBE_ID_REGEX.test(trimmed) ? trimmed : ''
}

const parseIso8601Duration = (iso?: string): number | null => {
    if (!iso) return null
    const match = iso.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i)
    if (!match) return null

    const days = Number(match[1] || 0)
    const hours = Number(match[2] || 0)
    const minutes = Number(match[3] || 0)
    const seconds = Number(match[4] || 0)

    return days * 86400 + hours * 3600 + minutes * 60 + seconds
}

const isAllowedYoutubeThumbUrl = (url?: string | null): url is string => {
    if (!url) return false
    try {
        const parsed = new URL(url)
        return (
            parsed.protocol === 'https:' && (parsed.hostname === 'i.ytimg.com' || parsed.hostname === 'img.youtube.com')
        )
    } catch {
        return false
    }
}

type LessonPayloadBody = z.infer<typeof createLessonSchema>['body']

class LessonService {
    getYoutubeMetadata = async (input: string) => {
        try {
            const videoId = extractYoutubeVideoId(input)
            if (!videoId) {
                if (isYoutubePlaylistOnlyUrl(input)) {
                    throw new BadRequestError({
                        message:
                            'Đây là link Playlist YouTube (không có ID video đơn lẻ). Vui lòng mở 1 video cụ thể rồi copy link dạng youtube.com/watch?v=... hoặc youtu.be/...',
                    })
                }
                throw new BadRequestError({ message: 'Link hoặc Video ID YouTube không hợp lệ' })
            }

            const apiKey = process.env.YOUTUBE_API_KEY?.trim()
            let apiWarning: string | undefined

            if (apiKey) {
                const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`
                const response = await fetch(apiUrl)

                if (response.ok) {
                    const data = (await response.json()) as {
                        items?: Array<{
                            snippet?: {
                                title?: string
                                thumbnails?: Record<string, { url?: string }>
                            }
                            contentDetails?: {
                                duration?: string
                            }
                        }>
                    }

                    const videoItem = data.items?.[0]
                    if (!videoItem) {
                        throw new NotFoundError({ message: 'Không tìm thấy video YouTube với ID này' })
                    }

                    const thumbs = videoItem.snippet?.thumbnails
                    const thumbnailUrl =
                        thumbs?.maxres?.url ||
                        thumbs?.standard?.url ||
                        thumbs?.high?.url ||
                        thumbs?.medium?.url ||
                        thumbs?.default?.url ||
                        `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`

                    const duration = parseIso8601Duration(videoItem.contentDetails?.duration)

                    return {
                        video_id: videoId,
                        title: videoItem.snippet?.title ?? '',
                        duration,
                        thumbnail_url: thumbnailUrl,
                        source: 'youtube_api' as const,
                        duration_available: duration !== null,
                    }
                }

                apiWarning = 'YOUTUBE_API_KEY không hợp lệ hoặc hết quota; tạm thời chỉ lấy được tiêu đề và thumbnail.'
            } else {
                apiWarning = 'Chưa cấu hình YOUTUBE_API_KEY trên server nên chưa tự lấy được thời lượng video.'
            }

            const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`
            const oembedRes = await fetch(oembedUrl)

            if (oembedRes.status === 404 || oembedRes.status === 401 || oembedRes.status === 403) {
                throw new NotFoundError({ message: 'Không tìm thấy video YouTube hoặc video đang ở chế độ riêng tư' })
            }

            if (!oembedRes.ok) {
                throw new BadRequestError({ message: 'Không thể kết nối tới YouTube để lấy thông tin video' })
            }

            const oembedData = (await oembedRes.json()) as {
                title?: string
                thumbnail_url?: string
            }

            return {
                video_id: videoId,
                title: oembedData.title ?? '',
                duration: null,
                thumbnail_url: oembedData.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
                source: 'oembed' as const,
                duration_available: false,
                warning: apiWarning,
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    private syncLessonDetail = async ({
        lessonId,
        currentUserId,
        data,
        transaction,
        existingThumbnailPath,
    }: {
        lessonId: string
        currentUserId: string
        data: LessonPayloadBody
        transaction: Transaction
        existingThumbnailPath?: string | null
    }) => {
        switch (data.type) {
            case 'VIDEO': {
                const { video_path, duration, upload_id, video_upload_id, video_provider, thumbnail_url } = data.detail
                const isYoutube = video_provider === 'YOUTUBE'
                const trimmedVideoPath = video_path?.trim() || ''
                const youtubeId = isYoutube ? extractYoutubeVideoId(trimmedVideoPath) : null

                if (isYoutube && !youtubeId) {
                    if (isYoutubePlaylistOnlyUrl(trimmedVideoPath)) {
                        throw new BadRequestError({
                            message:
                                'Link Playlist YouTube không dùng cho 1 bài học đơn lẻ. Vui lòng copy link của video cụ thể (watch?v=...).',
                        })
                    }
                    throw new BadRequestError({ message: 'Đường dẫn hoặc ID video YouTube không hợp lệ' })
                }

                let thumbnailPath = existingThumbnailPath || null
                if (upload_id) {
                    thumbnailPath = await S3Service.verifyUploadId({
                        uploadId: upload_id,
                        currentUserId,
                        folder: 'lessons',
                    })
                } else if (isYoutube && youtubeId) {
                    if (isAllowedYoutubeThumbUrl(thumbnail_url)) {
                        thumbnailPath = thumbnail_url
                    } else if (!thumbnailPath) {
                        thumbnailPath = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
                    }
                }

                if (!thumbnailPath) {
                    throw new BadRequestError({ message: 'Vui lòng tải lên ảnh bìa cho video' })
                }

                const existingVideo = await LessonVideo.findOne({
                    where: { lesson_id: lessonId },
                    transaction,
                })

                let resolvedVideoPath = youtubeId || ''
                if (!isYoutube) {
                    if (video_upload_id) {
                        resolvedVideoPath = await S3Service.verifyUploadId({
                            uploadId: video_upload_id,
                            currentUserId,
                            folder: 'lessons',
                        })
                    } else if (existingVideo && existingVideo.getDataValue('video_provider') === 'UPLOAD') {
                        resolvedVideoPath = existingVideo.getDataValue('video_path')
                    } else {
                        throw new BadRequestError({ message: 'Vui lòng tải lên tệp video' })
                    }
                }

                const payload = {
                    thumbnail_path: thumbnailPath,
                    lesson_id: lessonId,
                    video_path: resolvedVideoPath,
                    video_id: youtubeId,
                    duration,
                    video_provider,
                }

                if (existingVideo) {
                    await existingVideo.update(payload, { transaction })
                } else {
                    await LessonVideo.create(payload, { transaction })
                }
                break
            }
            case 'CODING': {
                const { files, hints, test_cases } = data.detail

                let codingDetail = await LessonCoding.findOne({
                    where: { lesson_id: lessonId },
                    transaction,
                })

                if (codingDetail) {
                    await codingDetail.update({ hints: hints ?? null }, { transaction })
                    const codingId = codingDetail.get('id')
                    await Promise.all([
                        LessonCodingFile.destroy({ where: { coding_id: codingId }, transaction }),
                        TestCase.destroy({ where: { lesson_coding_id: codingId }, transaction }),
                    ])
                } else {
                    codingDetail = await LessonCoding.create(
                        {
                            lesson_id: lessonId,
                            hints: hints ?? null,
                        },
                        { transaction },
                    )
                }

                const codingId = codingDetail.get('id')
                if (codingId) {
                    await LessonCodingFile.bulkCreate(
                        files.map((file) => ({
                            coding_id: codingId,
                            file_name: file.file_name,
                            code: file.code || '',
                            read_only: file.read_only || false,
                        })),
                        { transaction },
                    )

                    if (test_cases && test_cases.length > 0) {
                        await TestCase.bulkCreate(
                            test_cases.map((testCase) => ({
                                assertion: testCase.assertion,
                                name: testCase.name ?? null,
                                lesson_coding_id: codingId,
                            })),
                            { transaction },
                        )
                    }
                }
                break
            }
            case 'QUESTION': {
                const { options } = data.detail
                const correctCount = options.filter((opt) => opt.is_correct).length

                if (correctCount !== 1) {
                    throw new BadRequestError({ message: 'Phải có duy nhất 1 đáp án đúng' })
                }

                await LessonQuestion.destroy({
                    where: { lesson_id: lessonId },
                    transaction,
                })

                await LessonQuestion.bulkCreate(
                    options.map((opt) => ({
                        lesson_id: lessonId,
                        option: opt.option,
                        is_correct: opt.is_correct,
                        explanation: opt.explanation || null,
                    })),
                    { transaction },
                )
                break
            }
            default:
                break
        }
    }

    createLesson = async (
        data: {
            course_id: string
            chapter_id: string
            currentUserId: string
        } & LessonPayloadBody,
    ) => {
        try {
            const { type, content, title, course_id, chapter_id, currentUserId } = data
            const normalizedTitle = title.trim()

            // validate course_id and chapter_id
            const [hasCourse, hasChapter] = await Promise.all([
                Course.unscoped().findByPk(course_id),
                Chapter.findOne({
                    where: {
                        id: chapter_id,
                        course_id,
                    },
                }),
            ])

            if (!hasCourse) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            if (!hasChapter) {
                throw new NotFoundError({ message: 'Chương không tồn tại' })
            }

            // validate title
            const hasTitle = await Lesson.findOne({
                where: {
                    title: normalizedTitle,
                    chapter_id,
                },
            })

            if (hasTitle) {
                throw new ConflictError({ message: 'Bài học đã tồn tại' })
            }

            // get last lesson to get order
            const lastLesson = await Lesson.findOne({
                where: { chapter_id },
                order: [['order', 'DESC']],
                attributes: ['order'],
            })

            const createdLesson = await sequelize.transaction(async (t) => {
                const lesson = await Lesson.create(
                    {
                        type,
                        content,
                        title: normalizedTitle,
                        chapter_id,
                        order: (lastLesson?.get('order') || 0) + 10,
                        uploaded_by: currentUserId,
                    },
                    { transaction: t },
                )

                await this.syncLessonDetail({
                    lessonId: lesson.id,
                    currentUserId,
                    data,
                    transaction: t,
                })

                return lesson
            })

            return await this.getAdminLessonDetail(createdLesson.id)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getAdminLessonDetail = async (lessonId: string) => {
        try {
            const lesson = await Lesson.findByPk(lessonId, {
                include: [
                    {
                        model: LessonVideo,
                        as: 'video',
                    },
                    {
                        model: LessonCoding,
                        as: 'coding',
                        include: [
                            {
                                model: LessonCodingFile,
                                as: 'files',
                            },
                            {
                                model: TestCase,
                                as: 'test_cases',
                            },
                        ],
                    },
                    {
                        model: LessonQuestion,
                        as: 'answers',
                    },
                ],
            })

            if (!lesson) {
                throw new NotFoundError({ message: 'Không tìm thấy bài học' })
            }

            return lesson
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateLesson = async ({
        lessonId,
        currentUserId,
        data,
    }: {
        lessonId: string
        currentUserId: string
        data: LessonPayloadBody
    }) => {
        try {
            const existingLesson = await Lesson.findByPk(lessonId, {
                include: [
                    {
                        model: LessonVideo,
                        as: 'video',
                    },
                ],
            })

            if (!existingLesson) {
                throw new NotFoundError({ message: 'Không tìm thấy bài học' })
            }

            const normalizedTitle = data.title.trim()
            const duplicate = await Lesson.findOne({
                where: {
                    chapter_id: existingLesson.chapter_id,
                    title: normalizedTitle,
                    id: { [Op.ne]: lessonId },
                },
                attributes: ['id'],
            })

            if (duplicate) {
                throw new ConflictError({ message: 'Tên bài học đã tồn tại trong chương này' })
            }

            const existingThumbnailPath = existingLesson.video?.getDataValue('thumbnail_path') ?? null

            await sequelize.transaction(async (t) => {
                if (existingLesson.type !== data.type) {
                    await Promise.all([
                        LessonVideo.destroy({ where: { lesson_id: lessonId }, transaction: t }),
                        LessonCoding.destroy({ where: { lesson_id: lessonId }, transaction: t }),
                        LessonQuestion.destroy({ where: { lesson_id: lessonId }, transaction: t }),
                    ])
                }

                await existingLesson.update(
                    {
                        title: normalizedTitle,
                        content: data.content,
                        type: data.type,
                    },
                    { transaction: t },
                )

                await this.syncLessonDetail({
                    lessonId,
                    currentUserId,
                    data,
                    transaction: t,
                    existingThumbnailPath: existingLesson.type === data.type ? existingThumbnailPath : null,
                })
            })

            return await this.getAdminLessonDetail(lessonId)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteLesson = async (lessonId: string) => {
        try {
            const lesson = await Lesson.findByPk(lessonId)
            if (!lesson) {
                throw new NotFoundError({ message: 'Không tìm thấy bài học' })
            }

            await lesson.destroy()
            return { id: lessonId }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    reorderLessons = async ({
        course_id,
        chapter_id,
        ordered_ids,
    }: {
        course_id: string
        chapter_id: string
        ordered_ids: string[]
    }) => {
        try {
            const chapter = await Chapter.findOne({
                where: { id: chapter_id, course_id },
                attributes: ['id'],
            })

            if (!chapter) {
                throw new NotFoundError({ message: 'Chương không tồn tại trong khóa học này' })
            }

            const lessons = await Lesson.findAll({
                where: { chapter_id },
                attributes: ['id'],
            })

            const lessonIds = new Set(lessons.map((l) => l.id))
            if (ordered_ids.length !== lessonIds.size || ordered_ids.some((id) => !lessonIds.has(id))) {
                throw new BadRequestError({ message: 'Danh sách ID bài học không khớp với chương' })
            }

            await sequelize.transaction(async (t) => {
                await Promise.all(
                    ordered_ids.map((id, index) =>
                        Lesson.update(
                            { order: (index + 1) * 10 },
                            {
                                where: { id, chapter_id },
                                transaction: t,
                            },
                        ),
                    ),
                )
            })

            return { course_id, chapter_id, ordered_ids }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getLessonById = async ({ lessonId, currentUserId }: { lessonId: string; currentUserId?: string }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            // check user progress status
            const userLessonProgress = await UserLessonProgress.findOne({
                where: {
                    user_id: currentUserId,
                    lesson_id: lessonId,
                },
            })

            if (!userLessonProgress) {
                const targetChapter = await Chapter.findOne({
                    include: [
                        {
                            model: Lesson,
                            as: 'lessons',
                            where: { id: lessonId },
                            attributes: ['id'],
                        },
                    ],
                    attributes: ['course_id'],
                })

                const courseId = targetChapter?.getDataValue('course_id')
                const orderedLessons = courseId ? await this.getOrderedLessonsInCourse(courseId) : []
                const firstLessonId = orderedLessons[0]?.id

                // if this lesson is the first lesson of this course, auto create user lesson progress
                if (firstLessonId === lessonId) {
                    await UserLessonProgress.create({
                        user_id: currentUserId,
                        lesson_id: lessonId,
                        status: 'IN_PROGRESS',
                    })
                } else {
                    throw new ForBiddenError({ message: 'Bài học này chưa mở khóa, vui lòng học các bài trước.' })
                }
            }

            const lesson = await Lesson.findByPk(lessonId, {
                include: [
                    {
                        model: LessonVideo,
                        as: 'video',
                    },
                    {
                        model: LessonCoding,
                        as: 'coding',
                        include: [
                            {
                                model: LessonCodingFile,
                                as: 'files',
                            },
                            {
                                model: TestCase,
                                as: 'test_cases',
                            },
                        ],
                    },
                    {
                        model: LessonQuestion,
                        as: 'answers',
                    },
                    {
                        model: UserLessonProgress,
                        as: 'progress',
                        where: {
                            user_id: currentUserId,
                        },
                        required: false,
                    },
                ],
            })

            if (!lesson) {
                throw new NotFoundError({ message: 'Không tìm thấy bài học' })
            }

            const { prevLesson, nextLesson } = await this.getPrevAndNextLesson(lessonId)

            lesson.setDataValue('prev_lesson_id', prevLesson?.getDataValue('id') ?? null)
            lesson.setDataValue('next_lesson_id', nextLesson?.getDataValue('id') ?? null)

            if (lesson.type === 'CODING') {
                const userLessonCode = await UserLessonCode.findAll({
                    where: {
                        user_id: currentUserId,
                        lesson_id: lessonId,
                    },
                })

                lesson.setDataValue('user_codes', userLessonCode)
            }

            // check user is joined course
            const chapter = await Chapter.findByPk(lesson.get('chapter_id'))

            const courseId = chapter?.get('course_id')

            const joinedCourse = await UserCourse.findOne({
                where: {
                    user_id: currentUserId,
                    course_id: courseId,
                },
            })

            if (!joinedCourse) {
                throw new ForBiddenError({ message: 'Bạn chưa đăng ký khóa học này' })
            }

            return lesson
        } catch (error) {
            return handleServiceError(error)
        }
    }

    saveLessonCode = async ({
        files,
        lessonId,
        currentUserId,
    }: {
        files: {
            file_name: string
            code: string
        }[]
        lessonId: string
        currentUserId?: string
    }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            // Validate that the filenames match the original filenames.
            const originalFiles = await LessonCodingFile.findAll({
                include: {
                    model: LessonCoding,
                    as: 'coding',
                    where: { lesson_id: lessonId },
                },
                attributes: ['file_name', 'code'],
            })

            const fileNameMap = new Map(
                originalFiles.map((file) => {
                    return [file.file_name, file.code]
                }),
            )

            const invalidFiles = files.filter((file) => {
                return !fileNameMap.has(file.file_name)
            })

            if (invalidFiles.length) {
                throw new BadRequestError({ message: 'Tên file không khớp với file gốc', error: invalidFiles })
            }

            /**
             * Upsert files within a transaction to avoid race conditions.
             * Relies on unique constraint on (user_id, lesson_id, file_name).
             */
            await UserLessonCode.bulkCreate(
                files.map((file) => ({
                    user_id: currentUserId,
                    lesson_id: lessonId,
                    file_name: file.file_name,
                    code: file.code,
                })),
                {
                    updateOnDuplicate: ['code'],
                },
            )

            return await UserLessonCode.findAll({
                where: {
                    user_id: currentUserId,
                    lesson_id: lessonId,
                },
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    private getOrderedLessonsInCourse = async (courseId: string) => {
        const chapters = await Chapter.findAll({
            where: { course_id: courseId },
            include: [
                {
                    model: Lesson,
                    as: 'lessons',
                    attributes: ['id', 'order', 'created_at'],
                },
            ],
            order: [
                ['order', 'ASC'],
                ['created_at', 'ASC'],
                [{ model: Lesson, as: 'lessons' }, 'order', 'ASC'],
                [{ model: Lesson, as: 'lessons' }, 'created_at', 'ASC'],
                [{ model: Lesson, as: 'lessons' }, 'id', 'ASC'],
            ],
        })

        return chapters.flatMap((chapter) => chapter.getDataValue('lessons') ?? [])
    }

    getPrevAndNextLesson = async (lesson_id: string) => {
        const lesson = await Lesson.findByPk(lesson_id, {
            attributes: ['id'],
            include: [
                {
                    model: Chapter,
                    as: 'chapter',
                    attributes: ['course_id'],
                },
            ],
        })

        if (!lesson) {
            throw new NotFoundError({ message: 'Không tìm thấy bài học' })
        }

        const courseId = lesson.getDataValue('chapter')?.getDataValue('course_id')
        if (!courseId) {
            return { prevLesson: null, nextLesson: null }
        }

        const orderedLessons = await this.getOrderedLessonsInCourse(courseId)
        const currentIndex = orderedLessons.findIndex((item) => item.getDataValue('id') === lesson_id)

        if (currentIndex === -1) {
            return { prevLesson: null, nextLesson: null }
        }

        const prevLesson = currentIndex > 0 ? orderedLessons[currentIndex - 1] : null
        const nextLesson = currentIndex < orderedLessons.length - 1 ? orderedLessons[currentIndex + 1] : null

        return { prevLesson, nextLesson }
    }

    passLesson = async ({ lessonId, currentUserId }: { lessonId: string; currentUserId?: string }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            const { prevLesson, nextLesson } = await this.getPrevAndNextLesson(lessonId)

            // check prev lesson is completed
            if (prevLesson) {
                const prevLessonProgress = await UserLessonProgress.findOne({
                    where: {
                        user_id: currentUserId,
                        lesson_id: prevLesson.get('id'),
                    },
                })

                if (!prevLessonProgress || prevLessonProgress.getDataValue('status') !== 'COMPLETED') {
                    throw new ForBiddenError({ message: 'Bạn chưa hoàn thành bài học trước' })
                }
            }

            // check current lesson progress
            const lessonProgress = await UserLessonProgress.findOne({
                where: {
                    user_id: currentUserId,
                    lesson_id: lessonId,
                },
            })

            const lessonProgressData = await sequelize.transaction(async (t) => {
                let lessonProgressData = lessonProgress

                if (lessonProgress?.getDataValue('status') !== 'COMPLETED') {
                    if (lessonProgress?.getDataValue('status') === 'IN_PROGRESS') {
                        await UserLessonProgress.update(
                            {
                                status: 'COMPLETED',
                                completed_at: new Date(),
                            },
                            {
                                where: {
                                    user_id: currentUserId,
                                    lesson_id: lessonId,
                                },
                                transaction: t,
                            },
                        )
                    } else {
                        lessonProgressData = await UserLessonProgress.create(
                            {
                                user_id: currentUserId,
                                lesson_id: lessonId,
                                status: 'COMPLETED',
                                completed_at: new Date(),
                            },
                            { transaction: t },
                        )
                    }
                }

                // update next lesson status to IN_PROGRESS
                if (nextLesson) {
                    const nextLessonProgress = await UserLessonProgress.findOne({
                        where: {
                            user_id: currentUserId,
                            lesson_id: nextLesson.get('id'),
                        },
                        transaction: t,
                    })

                    if (!nextLessonProgress) {
                        await UserLessonProgress.create(
                            {
                                user_id: currentUserId,
                                lesson_id: nextLesson.get('id'),
                                status: 'IN_PROGRESS',
                            },
                            { transaction: t },
                        )
                    }
                }

                return lessonProgressData
            })

            return lessonProgressData
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new LessonService()
