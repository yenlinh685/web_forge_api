import bcrypt from 'bcrypt'
import { Op, QueryTypes } from 'sequelize'

import { BadRequestError, ConflictError, NotFoundError } from '../errors/errors'
import { Course, CourseCategory, CourseTag, User, UserCourse, UserLessonProgress } from '../models'
import BlogService from './BlogService'
import S3Service from './S3Service'
import { sequelize } from '~/config/database'
import { redisClient } from '~/config/redis'
import handleServiceError from '~/utils/handleServiceError'
import hashValue from '~/utils/hashValue'

interface CourseLessonCountRow {
    course_id: string
    total_lessons: string | number
}

interface UserCourseProgressRow {
    course_id: string
    completed_lessons: string | number
}

class UserService {
    getUserById = async (id: string) => {
        try {
            const user = await User.scope('withEmail').findByPk(id)

            if (!user) {
                throw new NotFoundError({ message: 'User not found' })
            }

            return user
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getProfileByNickname = async ({ nickname, currentUserId }: { nickname: string; currentUserId?: string }) => {
        try {
            const targetUser = await User.scope('withEmail').findOne({
                where: {
                    nickname: nickname.trim(),
                    is_active: true,
                    is_blocked: false,
                },
            })

            if (!targetUser) {
                throw new NotFoundError({ message: 'Không tìm thấy hồ sơ người dùng này' })
            }

            const isOwner = Boolean(currentUserId && currentUserId === targetUser.id)
            const serializedUser = targetUser.toJSON() as Record<string, any>
            if (!isOwner) {
                delete serializedUser.email
            }

            const [userCourses, completedLessonsCount, publishedBlogsRes, savedBlogsRes] = await Promise.all([
                UserCourse.findAll({
                    where: { user_id: targetUser.id },
                    include: [
                        {
                            model: Course,
                            as: 'course',
                            required: true,
                            include: [
                                { model: CourseCategory, as: 'category', attributes: ['id', 'name'] },
                                { model: CourseTag, as: 'tag', attributes: ['id', 'name'] },
                            ],
                        },
                    ],
                    order: [['updated_at', 'DESC']],
                }),
                UserLessonProgress.count({
                    where: {
                        user_id: targetUser.id,
                        status: 'COMPLETED',
                    },
                }),
                BlogService.getBlogs({
                    page: 1,
                    perPage: 20,
                    userId: targetUser.id,
                    currentUserId,
                }),
                isOwner
                    ? BlogService.getBlogs({
                          page: 1,
                          perPage: 20,
                          saved: true,
                          currentUserId: targetUser.id,
                      })
                    : Promise.resolve(null),
            ])

            const courseIds = userCourses.map((uc) => uc.course_id)
            const totalLessonsMap = new Map<string, number>()
            const completedLessonsMap = new Map<string, number>()

            if (courseIds.length > 0) {
                const [totalRows, completedRows] = await Promise.all([
                    sequelize.query<CourseLessonCountRow>(
                        `
                        SELECT c.course_id, COUNT(l.id) AS total_lessons
                        FROM chapters c
                        LEFT JOIN lessons l ON l.chapter_id = c.id
                        WHERE c.course_id IN (:courseIds)
                        GROUP BY c.course_id
                        `,
                        {
                            replacements: { courseIds },
                            type: QueryTypes.SELECT,
                        },
                    ),
                    sequelize.query<UserCourseProgressRow>(
                        `
                        SELECT c.course_id, COUNT(ulp.id) AS completed_lessons
                        FROM user_lesson_progress ulp
                        INNER JOIN lessons l ON l.id = ulp.lesson_id
                        INNER JOIN chapters c ON c.id = l.chapter_id
                        WHERE ulp.user_id = :userId
                          AND ulp.status = 'COMPLETED'
                          AND c.course_id IN (:courseIds)
                        GROUP BY c.course_id
                        `,
                        {
                            replacements: { userId: targetUser.id, courseIds },
                            type: QueryTypes.SELECT,
                        },
                    ),
                ])

                totalRows.forEach((row) => {
                    totalLessonsMap.set(row.course_id, Number(row.total_lessons) || 0)
                })
                completedRows.forEach((row) => {
                    completedLessonsMap.set(row.course_id, Number(row.completed_lessons) || 0)
                })
            }

            const enrolledCourses = userCourses.map((uc) => {
                const ucJson = uc.toJSON() as Record<string, any>
                const course = ucJson.course
                const totalLessons = totalLessonsMap.get(uc.course_id) ?? 0
                const completedInCourse = completedLessonsMap.get(uc.course_id) ?? 0
                const progressPercent =
                    uc.status === 'COMPLETED'
                        ? 100
                        : totalLessons > 0
                          ? Math.min(100, Math.round((completedInCourse / totalLessons) * 100))
                          : 0

                return {
                    ...course,
                    course_status: uc.status,
                    joined_at: uc.created_at,
                    completed_at: uc.completed_at,
                    total_lessons: totalLessons,
                    completed_lessons: completedInCourse,
                    progress_percent: progressPercent,
                }
            })

            const completedCoursesCount = enrolledCourses.filter((c) => c.course_status === 'COMPLETED').length

            return {
                user: {
                    ...serializedUser,
                    is_owner: isOwner,
                },
                stats: {
                    enrolled_courses_count: enrolledCourses.length,
                    completed_courses_count: completedCoursesCount,
                    completed_lessons_count: completedLessonsCount,
                    blogs_count: publishedBlogsRes.total,
                },
                courses: enrolledCourses,
                blogs: publishedBlogsRes.blogs,
                ...(isOwner && savedBlogsRes ? { saved_blogs: savedBlogsRes.blogs } : {}),
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateMe = async ({
        currentUserId,
        first_name,
        last_name,
        nickname,
        upload_id,
    }: {
        currentUserId: string
        first_name: string
        last_name: string
        nickname: string
        upload_id?: string | null
    }) => {
        try {
            const user = await User.scope('withEmail').findByPk(currentUserId)
            if (!user) {
                throw new NotFoundError({ message: 'Không tìm thấy tài khoản' })
            }

            const trimmedNickname = nickname.trim()
            if (trimmedNickname !== user.nickname) {
                const conflictUser = await User.findOne({
                    where: {
                        nickname: trimmedNickname,
                        id: { [Op.ne]: currentUserId },
                    },
                    attributes: ['id'],
                })

                if (conflictUser) {
                    throw new ConflictError({ message: 'Nickname này đã được sử dụng, vui lòng chọn tên khác' })
                }
            }

            let nextAvatarPath = user.getDataValue('avatar_path')
            if (upload_id) {
                nextAvatarPath = await S3Service.verifyUploadId({
                    uploadId: upload_id,
                    currentUserId,
                    folder: 'avatars',
                })
            }

            await user.update({
                first_name: first_name.trim(),
                last_name: last_name.trim(),
                nickname: trimmedNickname,
                avatar_path: nextAvatarPath,
            })

            await redisClient.del(`user:${currentUserId}`)

            return user
        } catch (error) {
            return handleServiceError(error)
        }
    }

    changeMyPassword = async ({
        currentUserId,
        current_password,
        new_password,
    }: {
        currentUserId: string
        current_password: string
        new_password: string
    }) => {
        try {
            const user = await User.unscoped().findByPk(currentUserId)
            if (!user) {
                throw new NotFoundError({ message: 'Không tìm thấy tài khoản' })
            }

            if (user.sign_in_provider !== 'email') {
                throw new BadRequestError({
                    message: 'Tài khoản đăng nhập qua Google / GitHub không sử dụng mật khẩu nội bộ',
                })
            }

            const hashedPassword = user.getDataValue('password') || ''
            if (!bcrypt.compareSync(current_password, hashedPassword)) {
                throw new BadRequestError({ message: 'Mật khẩu hiện tại không chính xác' })
            }

            const nextHashedPassword = await hashValue(new_password)
            await user.update({ password: nextHashedPassword })
            await redisClient.del(`user:${currentUserId}`)

            return { message: 'Đổi mật khẩu thành công' }
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new UserService()
