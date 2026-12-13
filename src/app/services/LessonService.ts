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

const extractYoutubeVideoId = (input: string): string => {
    const trimmed = input.trim()
    if (!trimmed) return ''

    try {
        if (/^https?:\/\//i.test(trimmed)) {
            const url = new URL(trimmed)
            if (url.hostname.includes('youtu.be')) {
                return url.pathname.replace(/^\/+/, '').split('/')[0] || trimmed
            }
            const vParam = url.searchParams.get('v')
            if (vParam) return vParam

            const embedMatch = url.pathname.match(/\/(?:embed|shorts|live)\/([^/?#]+)/)
            if (embedMatch?.[1]) return embedMatch[1]
        }
    } catch {
        // Fallback to raw ID if not a valid URL
    }

    return trimmed
}

type LessonPayloadBody = z.infer<typeof createLessonSchema>['body']

class LessonService {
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
                const { video_path, duration, upload_id, video_provider } = data.detail
                const isYoutube = video_provider === 'YOUTUBE'
                const youtubeId = isYoutube ? extractYoutubeVideoId(video_path) : null

                if (isYoutube && !youtubeId) {
                    throw new BadRequestError({ message: 'Đường dẫn hoặc ID video YouTube không hợp lệ' })
                }

                let thumbnailPath = existingThumbnailPath || null
                if (upload_id) {
                    thumbnailPath = await S3Service.verifyUploadId({
                        uploadId: upload_id,
                        currentUserId,
                        folder: 'lessons',
                    })
                } else if (!thumbnailPath && isYoutube && youtubeId) {
                    thumbnailPath = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
                }

                if (!thumbnailPath) {
                    throw new BadRequestError({ message: 'Vui lòng tải lên ảnh bìa cho video' })
                }

                const existingVideo = await LessonVideo.findOne({
                    where: { lesson_id: lessonId },
                    transaction,
                })

                const payload = {
                    thumbnail_path: thumbnailPath,
                    lesson_id: lessonId,
                    video_path: isYoutube ? youtubeId! : video_path,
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
                const firstLesson = await Lesson.findOne({
                    order: [['id', 'ASC']],
                })

                // if this lesson is the first lesson of the course, auto create user lesson progress
                if (firstLesson?.getDataValue('id') === lessonId) {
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

        // Get prev lesson and next lesson
        const [prevLesson, nextLesson] = await Promise.all([
            Lesson.findOne({
                where: {
                    id: {
                        [Op.lt]: lesson_id,
                    },
                },
                include: [
                    {
                        model: Chapter,
                        as: 'chapter',
                        where: {
                            course_id: courseId,
                        },
                        attributes: ['id'],
                    },
                ],
            }),
            Lesson.findOne({
                where: {
                    id: {
                        [Op.gt]: lesson_id,
                    },
                },
                include: [
                    {
                        model: Chapter,
                        as: 'chapter',
                        where: {
                            course_id: courseId,
                        },
                        attributes: ['id'],
                    },
                ],
            }),
        ])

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

                if (!prevLessonProgress) {
                    throw new ForBiddenError({ message: 'Bạn chưa hoàn thành bài học trước' })
                }
            }

            // check if lesson is already completed
            const lessonProgress = await UserLessonProgress.findOne({
                where: {
                    user_id: currentUserId,
                    lesson_id: lessonId,
                },
            })

            if (lessonProgress && lessonProgress.getDataValue('status') === 'COMPLETED') {
                throw new BadRequestError({ message: 'Bạn đã hoàn thành bài học này rồi.' })
            }

            const lessonProgressData = await sequelize.transaction(async (t) => {
                let lessonProgressData = null

                if (lessonProgress?.getDataValue('status') === 'IN_PROGRESS') {
                    lessonProgressData = await UserLessonProgress.update(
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

                // update next lesson status to IN_PROGRESS
                if (nextLesson) {
                    const nextLessonProgress = await UserLessonProgress.findOne({
                        where: {
                            user_id: currentUserId,
                            lesson_id: nextLesson.get('id'),
                        },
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
