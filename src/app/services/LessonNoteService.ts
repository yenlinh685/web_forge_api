import { Op, OrderItem, WhereOptions } from 'sequelize'

import { BadRequestError, ForBiddenError, NotFoundError, UnauthorizedError } from '../errors/errors'
import { Chapter, Lesson, LessonNote, LessonVideo, UserCourse } from '../models'
import { GetLessonNotesCursor, LessonNoteSort } from '../validators/api/lessonNoteSchema'
import { decodeCursor, encodeCursor } from '~/utils/cursor'
import handleServiceError from '~/utils/handleServiceError'

class LessonNoteService {
    private verifyLessonAccess = async (lessonId: string, currentUserId?: string) => {
        if (!currentUserId) {
            throw new UnauthorizedError({ message: 'Unauthorized' })
        }

        const lesson = await Lesson.findByPk(lessonId, {
            include: [
                {
                    model: Chapter,
                    as: 'chapter',
                    attributes: ['id', 'course_id'],
                },
                {
                    model: LessonVideo,
                    as: 'video',
                    attributes: ['id', 'duration'],
                },
            ],
        })

        if (!lesson) {
            throw new NotFoundError({ message: 'Không tìm thấy bài học' })
        }

        const courseId = lesson.chapter?.get('course_id')

        if (!courseId) {
            throw new NotFoundError({ message: 'Không tìm thấy khóa học của bài học' })
        }

        const joinedCourse = await UserCourse.findOne({
            where: {
                user_id: currentUserId,
                course_id: courseId,
            },
        })

        if (!joinedCourse) {
            throw new ForBiddenError({ message: 'Bạn chưa đăng ký khóa học này' })
        }

        return { lesson, currentUserId }
    }

    private normalizeLessonTime = (lesson: Lesson, lessonTime?: number | null): number | null => {
        if (lesson.type !== 'VIDEO') {
            return null
        }

        if (lessonTime === undefined || lessonTime === null) {
            return 0
        }

        const normalized = Math.floor(Number(lessonTime))

        if (!Number.isFinite(normalized) || normalized < 0) {
            throw new BadRequestError({ message: 'Thời gian ghi chú không hợp lệ' })
        }

        const videoDuration = lesson.video?.duration

        if (videoDuration && videoDuration > 0 && normalized > videoDuration) {
            return videoDuration
        }

        return normalized
    }

    getNotes = async ({
        lessonId,
        currentUserId,
        sort = 'newest',
        limit = 15,
        cursor,
    }: {
        lessonId: string
        currentUserId?: string
        sort?: LessonNoteSort
        limit?: number
        cursor?: string
    }) => {
        try {
            const { currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const baseWhere: WhereOptions = {
                lesson_id: lessonId,
                user_id: userId,
            }

            let whereConditions: WhereOptions = { ...baseWhere }
            const order: OrderItem[] = sort === 'oldest' ? [['id', 'ASC']] : [['id', 'DESC']]

            if (cursor) {
                const { last_id } = decodeCursor<GetLessonNotesCursor>(cursor)

                whereConditions = {
                    ...baseWhere,
                    id: sort === 'oldest' ? { [Op.gt]: last_id } : { [Op.lt]: last_id },
                }
            }

            const [rows, totalCount] = await Promise.all([
                LessonNote.findAll({
                    where: whereConditions,
                    limit: limit + 1,
                    order,
                }),
                LessonNote.count({
                    where: baseWhere,
                }),
            ])

            const hasNextPage = rows.length > limit
            const notes = hasNextPage ? rows.slice(0, limit) : rows
            const lastItem = notes[notes.length - 1]

            const nextCursor =
                hasNextPage && lastItem ? encodeCursor<GetLessonNotesCursor>({ last_id: lastItem.id }) : null

            return { notes, nextCursor, totalCount }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    createNote = async ({
        lessonId,
        currentUserId,
        title,
        content,
        lesson_time,
    }: {
        lessonId: string
        currentUserId?: string
        title: string
        content: string
        lesson_time?: number | null
    }) => {
        try {
            const { lesson, currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const normalizedTime = this.normalizeLessonTime(lesson, lesson_time)

            const note = await LessonNote.create({
                user_id: userId,
                lesson_id: lessonId,
                title: title.trim(),
                content: content.trim(),
                lesson_time: normalizedTime,
            })

            return note
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateNote = async ({
        lessonId,
        noteId,
        currentUserId,
        title,
        content,
        lesson_time,
    }: {
        lessonId: string
        noteId: string
        currentUserId?: string
        title?: string
        content?: string
        lesson_time?: number | null
    }) => {
        try {
            const { lesson, currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const note = await LessonNote.findOne({
                where: {
                    id: noteId,
                    lesson_id: lessonId,
                    user_id: userId,
                },
            })

            if (!note) {
                throw new NotFoundError({ message: 'Không tìm thấy ghi chú' })
            }

            const updatePayload: Partial<{
                title: string
                content: string
                lesson_time: number | null
            }> = {}

            if (title !== undefined) {
                updatePayload.title = title.trim()
            }

            if (content !== undefined) {
                updatePayload.content = content.trim()
            }

            if (lesson_time !== undefined) {
                updatePayload.lesson_time = this.normalizeLessonTime(lesson, lesson_time)
            } else if (lesson.type !== 'VIDEO') {
                updatePayload.lesson_time = null
            }

            await note.update(updatePayload)

            return note
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteNote = async ({
        lessonId,
        noteId,
        currentUserId,
    }: {
        lessonId: string
        noteId: string
        currentUserId?: string
    }) => {
        try {
            const { currentUserId: userId } = await this.verifyLessonAccess(lessonId, currentUserId)

            const note = await LessonNote.findOne({
                where: {
                    id: noteId,
                    lesson_id: lessonId,
                    user_id: userId,
                },
            })

            if (!note) {
                throw new NotFoundError({ message: 'Không tìm thấy ghi chú' })
            }

            await note.destroy()
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new LessonNoteService()
