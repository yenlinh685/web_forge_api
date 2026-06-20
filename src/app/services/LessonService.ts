import { z } from 'zod'

import { ConflictError, NotFoundError } from '../errors/errors'
import { Chapter, Course, LessonCoding, LessonCodingFile, LessonQuestion, LessonVideo } from '../models'
import Lesson from '../models/LessonModel'
import { createLessonSchema } from '../validators/api/lessonSchema'
import S3Service from './S3Service'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

class LessonService {
    createLesson = async ({
        type,
        content,
        title,
        detail,
        course_id,
        chapter_id,
        currentUserId,
    }: {
        content: string
        title: string
        course_id: string
        chapter_id: string
        currentUserId: string
    } & z.infer<typeof createLessonSchema>['body']) => {
        try {
            // validate course_id and chapter_id
            const [hasCourse, hasChapter] = await Promise.all([
                Course.findByPk(course_id),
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

            //validate title
            const hasTitle = await Lesson.findOne({
                where: {
                    title,
                    chapter_id,
                },
            })

            if (hasTitle) {
                throw new ConflictError({ message: 'Bài học đã tồn tại' })
            }

            //get last lesson to get order
            const lastLesson = await Lesson.findOne({
                where: { chapter_id },
                order: [['order', 'DESC']],
                attributes: ['order'],
            })

            const lesson = await sequelize.transaction(async (t) => {
                // crete lesson
                const lesson = await Lesson.create(
                    {
                        type,
                        content,
                        title,
                        chapter_id,
                        order: (lastLesson?.get('order') || 0) + 10,
                        uploaded_by: currentUserId,
                    },
                    {
                        transaction: t,
                    },
                )

                switch (type) {
                    case 'VIDEO':
                        {
                            const { video_path, duration, upload_id, video_provider } = detail

                            const objectKey = await S3Service.verifyUploadId({
                                uploadId: upload_id,
                                currentUserId,
                                folder: 'lessons',
                            })

                            await LessonVideo.create(
                                {
                                    thumbnail_path: objectKey,
                                    lesson_id: lesson.id,
                                    video_path,
                                    duration,
                                    video_provider,
                                },
                                {
                                    transaction: t,
                                },
                            )
                        }

                        break
                    case 'CODING':
                        {
                            const { files, hints, test_cases, description } = detail

                            const codingDetail = await LessonCoding.create(
                                {
                                    lesson_id: lesson.id,
                                    hints: JSON.stringify(hints),
                                    test_cases: JSON.stringify(test_cases),
                                    description,
                                },
                                {
                                    transaction: t,
                                },
                            )

                            const codingId = codingDetail.get('id')

                            if (codingId) {
                                const bulkData = files.map((file: any) => ({
                                    coding_id: codingId,
                                    file_name: file.file_name,
                                    code: file.code,
                                }))

                                await LessonCodingFile.bulkCreate(bulkData, {
                                    transaction: t,
                                })
                            }
                        }
                        break
                    case 'QUESTION':
                        {
                            const { options, question, answer } = detail

                            await LessonQuestion.create(
                                {
                                    lesson_id: lesson.id,
                                    question,
                                    options: JSON.stringify(options),
                                    answer,
                                },
                                {
                                    transaction: t,
                                },
                            )
                        }
                        break
                    default:
                        break
                }

                return lesson
            })

            return lesson
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new LessonService()
