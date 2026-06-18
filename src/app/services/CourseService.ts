import { pickBy } from 'lodash'
import slugify from 'slugify'

import { BadRequestError, NotFoundError } from '../errors/errors'
import { Chapter, Course, CourseCategory, CourseTag } from '../models'
import S3Service from './S3Service'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

class CourseService {
    createCourse = async ({
        title,
        description,
        category_id,
        level,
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
        upload_id: string
        currentUserId: string
        slug: string
        tag_id: string
        detail?: string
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

            /**
             * check if title and slug is exist
             */

            const [hasTitle, hasSlug] = await Promise.all([
                Course.findOne({
                    where: {
                        title,
                    },
                }),
                Course.findOne({
                    where: {
                        slug,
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
            const lastCourse = await Course.findOne({
                order: [['sort_order', 'DESC']],
                attributes: ['sort_order'],
            })

            /**
             * create course
             */
            const createdCourse = await Course.create(
                {
                    title,
                    description,
                    category_id,
                    level,
                    thumbnail_path: objectKey,
                    status: 'PUBLISHED',
                    sort_order: (lastCourse?.get('sort_order') || 0) + 10,
                    slug: slugify(slug, { lower: true, locale: 'vi', strict: true }),
                    tag_id,
                    detail: detail ?? null,
                },
                {
                    logging: console.log,
                },
            )

            return createdCourse
        } catch (error) {
            console.log(error)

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
            const [hasChapter, hasCourse] = await Promise.all([
                Chapter.findOne({
                    where: {
                        title,
                        course_id,
                    },
                }),
                Course.findByPk(course_id),
            ])

            if (!hasCourse) {
                throw new NotFoundError({ message: 'Khóa học không tồn tại' })
            }

            if (hasChapter) {
                throw new BadRequestError({ message: 'Chương đã tồn tại' })
            }

            const lastChapter = await Chapter.findOne({
                where: { course_id },
                order: [['order', 'DESC']],
                attributes: ['order'],
            })

            const chapter = await Chapter.create({
                title,
                course_id,
                order: (lastChapter?.get('order') || 0) + 10,
            })

            return chapter
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new CourseService()
