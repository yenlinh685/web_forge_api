import { pickBy } from 'lodash'
import { Op } from 'sequelize'
import slugify from 'slugify'

import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../errors/errors'
import {
    Chapter,
    Course,
    CourseCategory,
    CourseTag,
    LessonCoding,
    LessonCodingFile,
    LessonQuestion,
    LessonVideo,
    TestCase,
    User,
    UserCourse,
    UserLessonProgress,
} from '../models'
import Lesson from '../models/LessonModel'
import S3Service from './S3Service'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

class CourseService {
    createCourse = async ({
        title,
        description,
        category_id,
        level,
        status,
        upload_id,
        currentUserId,
        slug,
        tag_id,
        detail,
    }: {
        title: string
        description: string
        category_id: string
        level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
        status?: 'PUBLISHED' | 'ARCHIVED'
        upload_id: string
        currentUserId: string
        slug: string
        tag_id: string
        detail?: string | null
    }) => {
        try {
            /**
             * check category is exist
             */
            const [category, tag] = await Promise.all([
                CourseCategory.findByPk(category_id),
                CourseTag.findByPk(tag_id),
            ])

            if (!category) {
                throw new NotFoundError({ message: 'Danh mục không tồn tại' })
            }

            if (!tag) {
                throw new NotFoundError({ message: 'Tag không tồn tại' })
            }

            /**
             * validate upload id
             */
            const objectKey = await S3Service.verifyUploadId({ uploadId: upload_id, currentUserId, folder: 'courses' })

            const normalizedSlug = slugify(slug, { lower: true, locale: 'vi', strict: true })
            if (!normalizedSlug) {
                throw new BadRequestError({ message: 'Slug khóa học không hợp lệ' })
            }

            /**
             * check if title and slug is exist
             */
            const [hasTitle, hasSlug] = await Promise.all([
                Course.unscoped().findOne({
                    where: {
                        title,
                    },
                }),
                Course.unscoped().findOne({
                    where: {
                        slug: normalizedSlug,
                    },
                }),
            ])

            if (hasTitle) {
                throw new BadRequestError({ message: 'Tiêu đề khóa học đã tồn tại' })
            }

            if (hasSlug) {
                throw new BadRequestError({ message: 'Slug khóa học đã tồn tại' })
            }

            /**
             * get last course to get sort_order
             */
            const lastCourse = await Course.unscoped().findOne({
                order: [['sort_order', 'DESC']],
                attributes: ['sort_order'],
            })

            /**
             * create course
             */
            const createdCourse = await Course.create({
                title,
                description,
                category_id,
                level,
                thumbnail_path: objectKey,
                status: status ?? 'PUBLISHED',
                sort_order: (lastCourse?.get('sort_order') || 0) + 10,
                slug: normalizedSlug,
                tag_id,
                detail: detail ?? null,
                created_by: currentUserId,
            })

            return createdCourse
        } catch (error) {
            console.log(error)

            return handleServiceError(error)
        }
    }

    getAdminCourses = async ({
        page,
        per_page,
        level,
        status,
        category_id,
        tag_id,
        q,
    }: {
        page: number
        per_page: number
        level?: string
        status?: 'PUBLISHED' | 'ARCHIVED'
        category_id?: string
        tag_id?: string
        q?: string
    }) => {
        try {
            const whereClause: Record<string, any> = pickBy(
                {
                    level,
                    status,
                    category_id,
                    tag_id,
                },
                (value) => value !== undefined && value !== null,
            )

            if (q) {
                whereClause[Op.or as any] = [
                    { title: { [Op.like]: `%${q}%` } },
                    { description: { [Op.like]: `%${q}%` } },
                    { slug: { [Op.like]: `%${q}%` } },
                ]
            }

            const { rows: courses, count: total } = await Course.unscoped().findAndCountAll({
                limit: per_page,
                offset: (page - 1) * per_page,
                order: [
                    ['created_at', 'DESC'],
                    ['sort_order', 'ASC'],
                ],
                attributes: {
                    include: [
                        [
                            sequelize.literal(`
                                (
                                    SELECT COUNT(*)
                                    FROM chapters
                                    WHERE chapters.course_id = Course.id
                                )
                            `),
                            'chapters_count',
                        ],
                    ],
                },
                include: [
                    {
                        model: CourseCategory,
                        as: 'category',
                    },
                    {
                        model: CourseTag,
                        as: 'tag',
                    },
                ],
                where: whereClause,
            })

            return { courses, total }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateCourse = async ({
        courseId,
        currentUserId,
        data,
    }: {
        courseId: string
        currentUserId: string
        data: {
            title?: string
            description?: string
            slug?: string
            category_id?: string
            tag_id?: string
            level?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
            status?: 'PUBLISHED' | 'ARCHIVED'
            upload_id?: string
            detail?: string | null
            sort_order?: number
        }
    }) => {
        try {
            const course = await Course.unscoped().findByPk(courseId)
            if (!course) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            if (data.category_id) {
                const category = await CourseCategory.findByPk(data.category_id)
                if (!category) {
                    throw new NotFoundError({ message: 'Danh mục không tồn tại' })
                }
            }

            if (data.tag_id) {
                const tag = await CourseTag.findByPk(data.tag_id)
                if (!tag) {
                    throw new NotFoundError({ message: 'Tag không tồn tại' })
                }
            }

            const updatePayload: Record<string, any> = { ...data }
            delete updatePayload.upload_id

            if (data.title !== undefined) {
                const hasTitle = await Course.unscoped().findOne({
                    where: {
                        title: data.title,
                        id: { [Op.ne]: courseId },
                    },
                    attributes: ['id'],
                })
                if (hasTitle) {
                    throw new BadRequestError({ message: 'Tiêu đề khóa học đã tồn tại' })
                }
            }

            if (data.slug !== undefined) {
                const normalizedSlug = slugify(data.slug, { lower: true, locale: 'vi', strict: true })
                if (!normalizedSlug) {
                    throw new BadRequestError({ message: 'Slug khóa học không hợp lệ' })
                }

                const hasSlug = await Course.unscoped().findOne({
                    where: {
                        slug: normalizedSlug,
                        id: { [Op.ne]: courseId },
                    },
                    attributes: ['id'],
                })
                if (hasSlug) {
                    throw new BadRequestError({ message: 'Slug khóa học đã tồn tại' })
                }

                updatePayload.slug = normalizedSlug
            }

            if (data.upload_id) {
                const objectKey = await S3Service.verifyUploadId({
                    uploadId: data.upload_id,
                    currentUserId,
                    folder: 'courses',
                })
                updatePayload.thumbnail_path = objectKey
            }

            await course.update(updatePayload)
            return await Course.unscoped().findByPk(courseId, {
                include: [
                    { model: CourseCategory, as: 'category' },
                    { model: CourseTag, as: 'tag' },
                ],
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteCourse = async (courseId: string) => {
        try {
            const course = await Course.unscoped().findByPk(courseId)
            if (!course) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            await course.destroy()
            return { id: courseId }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getCourses = async ({
        page,
        per_page,
        trending,
        level,
        category_id,
        tag_id,
        q,
        currentUserId,
    }: {
        page: number
        per_page: number
        trending: boolean
        level?: string
        category_id?: string
        tag_id?: string
        q?: string
        currentUserId?: string
    }) => {
        try {
            const { rows: courses, count: total } = await Course.findAndCountAll({
                limit: per_page,
                offset: (page - 1) * per_page,
                ...(trending && {
                    order: [['student_count', 'DESC']],
                }),
                attributes: {
                    include: [
                        [
                            sequelize.literal(`
                                (
                                    SELECT EXISTS (
                                        SELECT 1
                                        FROM user_courses
                                        WHERE user_courses.course_id = Course.id
                                        AND user_courses.user_id = ${sequelize.escape(currentUserId || '')}
                                    )
                                )
                            `),
                            'is_joined',
                        ],
                    ],
                },
                include: [
                    {
                        model: CourseCategory,
                        as: 'category',
                    },
                    {
                        model: CourseTag,
                        as: 'tag',
                    },
                ],
                where: pickBy(
                    {
                        level,
                        category_id,
                        tag_id,
                        title: q
                            ? sequelize.literal(
                                  `MATCH(title, description) AGAINST(${sequelize.escape(q + '*')} IN BOOLEAN MODE)`,
                              )
                            : undefined,
                    },
                    (value) => value !== undefined && value !== null,
                ),
            })

            return { courses, total }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getCategories = async () => {
        try {
            return await CourseCategory.findAll()
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getAllTags = async () => {
        try {
            const tags = await CourseTag.findAll()

            return tags
        } catch (error) {
            return handleServiceError(error)
        }
    }

    createChapter = async ({ title, course_id }: { title: string; course_id: string }) => {
        try {
            const normalizedTitle = title.trim()

            const [hasChapter, hasCourse] = await Promise.all([
                Chapter.findOne({
                    where: {
                        title: normalizedTitle,
                        course_id,
                    },
                }),
                Course.unscoped().findByPk(course_id),
            ])

            if (!hasCourse) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            if (hasChapter) {
                throw new ConflictError({ message: 'Chương đã tồn tại' })
            }

            const lastChapter = await Chapter.findOne({
                where: { course_id },
                order: [['order', 'DESC']],
                attributes: ['order'],
            })

            const chapter = await Chapter.create({
                title: normalizedTitle,
                course_id,
                order: (lastChapter?.get('order') || 0) + 10,
            })

            return chapter
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateChapter = async ({
        course_id,
        chapter_id,
        title,
    }: {
        course_id: string
        chapter_id: string
        title: string
    }) => {
        try {
            const normalizedTitle = title.trim()
            const chapter = await Chapter.findOne({
                where: { id: chapter_id, course_id },
            })

            if (!chapter) {
                throw new NotFoundError({ message: 'Chương không tồn tại' })
            }

            const duplicate = await Chapter.findOne({
                where: {
                    course_id,
                    title: normalizedTitle,
                    id: { [Op.ne]: chapter_id },
                },
                attributes: ['id'],
            })

            if (duplicate) {
                throw new ConflictError({ message: 'Tên chương đã tồn tại trong khóa học này' })
            }

            await chapter.update({ title: normalizedTitle })
            return chapter
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteChapter = async ({ course_id, chapter_id }: { course_id: string; chapter_id: string }) => {
        try {
            const chapter = await Chapter.findOne({
                where: { id: chapter_id, course_id },
            })

            if (!chapter) {
                throw new NotFoundError({ message: 'Chương không tồn tại' })
            }

            await chapter.destroy()
            return { id: chapter_id, course_id }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    reorderChapters = async ({ course_id, ordered_ids }: { course_id: string; ordered_ids: string[] }) => {
        try {
            const course = await Course.unscoped().findByPk(course_id, { attributes: ['id'] })
            if (!course) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            const chapters = await Chapter.findAll({
                where: { course_id },
                attributes: ['id'],
            })

            const chapterIds = new Set(chapters.map((c) => c.id))
            if (ordered_ids.length !== chapterIds.size || ordered_ids.some((id) => !chapterIds.has(id))) {
                throw new BadRequestError({ message: 'Danh sách ID chương không khớp với khóa học' })
            }

            await sequelize.transaction(async (t) => {
                await Promise.all(
                    ordered_ids.map((id, index) =>
                        Chapter.update(
                            { order: (index + 1) * 10 },
                            {
                                where: { id, course_id },
                                transaction: t,
                            },
                        ),
                    ),
                )
            })

            return { course_id, ordered_ids }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getAdminCourseDetail = async (courseId: string) => {
        try {
            const course = await Course.unscoped().findByPk(courseId, {
                include: [
                    {
                        model: CourseCategory,
                        as: 'category',
                    },
                    {
                        model: CourseTag,
                        as: 'tag',
                    },
                    {
                        model: User,
                        as: 'creator',
                    },
                    {
                        model: Chapter,
                        as: 'chapters',
                        include: [
                            {
                                model: Lesson,
                                as: 'lessons',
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
                            },
                        ],
                    },
                ],
                order: [
                    [{ model: Chapter, as: 'chapters' }, 'order', 'ASC'],
                    [{ model: Chapter, as: 'chapters' }, 'created_at', 'ASC'],
                    [{ model: Chapter, as: 'chapters' }, { model: Lesson, as: 'lessons' }, 'order', 'ASC'],
                    [{ model: Chapter, as: 'chapters' }, { model: Lesson, as: 'lessons' }, 'created_at', 'ASC'],
                ],
            })

            if (!course) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            const chapters = course.getDataValue('chapters')
            chapters?.forEach((chapter) => {
                const lessons = chapter.getDataValue('lessons')
                const totalDurationInSeconds = lessons?.reduce((total, lesson) => {
                    return total + (lesson.video ? lesson.video.duration || 0 : 0)
                }, 0)
                chapter.setDataValue('duration', totalDurationInSeconds ?? 0)
            })

            return course
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getCourseById = async ({ slug, currentUserId }: { slug: string; currentUserId?: string }) => {
        try {
            const course = await Course.findOne({
                where: {
                    slug,
                },
                attributes: {
                    include: [
                        [
                            sequelize.literal(`
                            (
                                SELECT 1
                                FROM user_courses
                                WHERE user_courses.user_id = ${sequelize.escape(currentUserId || '')}
                                AND user_courses.course_id = Course.id
                            )
                        `),
                            'is_joined',
                        ],
                    ],
                },
                include: [
                    {
                        model: Chapter,
                        as: 'chapters',
                        include: [
                            {
                                model: Lesson,
                                as: 'lessons',
                                include: [
                                    {
                                        model: LessonVideo,
                                        as: 'video',
                                        attributes: ['duration'],
                                    },
                                    {
                                        model: UserLessonProgress,
                                        as: 'progress',
                                        where: {
                                            user_id: currentUserId || '',
                                        },
                                        required: false,
                                    },
                                ],
                            },
                        ],
                    },
                    {
                        model: User,
                        as: 'creator',
                    },
                ],
                order: [
                    [{ model: Chapter, as: 'chapters' }, 'order', 'ASC'],
                    [{ model: Chapter, as: 'chapters' }, 'created_at', 'ASC'],
                    [{ model: Chapter, as: 'chapters' }, { model: Lesson, as: 'lessons' }, 'order', 'ASC'],
                    [{ model: Chapter, as: 'chapters' }, { model: Lesson, as: 'lessons' }, 'created_at', 'ASC'],
                ],
            })

            if (!course) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            // calc duration per chapter
            const chapters = course.getDataValue('chapters')

            chapters?.forEach((chapter) => {
                const lessons = chapter.getDataValue('lessons')

                const total_duration_in_seconds = lessons?.reduce((total, lesson) => {
                    return total + (lesson.video ? lesson.video.duration || 0 : 0)
                }, 0)

                chapter.setDataValue('duration', total_duration_in_seconds)
            })

            return course
        } catch (error) {
            return handleServiceError(error)
        }
    }

    registerCourse = async ({ course_id, currentUserId }: { course_id: string; currentUserId?: string }) => {
        try {
            if (!currentUserId) {
                throw new UnauthorizedError({ message: 'Unauthorized' })
            }

            // check if course is not exit

            const course = await Course.findByPk(course_id)

            if (!course) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            // check if user registered this course

            const userCourse = await UserCourse.findOne({
                where: {
                    user_id: currentUserId,
                    course_id,
                },
            })

            if (userCourse) {
                throw new ConflictError({ message: 'Bạn đã đăng ký khóa học này' })
            }

            await Promise.all([
                UserCourse.create({
                    user_id: currentUserId,
                    course_id,
                    status: 'ENROLLED',
                }),
                Course.increment('student_count', {
                    where: {
                        id: course_id,
                    },
                }),
            ])

            return course
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new CourseService()
