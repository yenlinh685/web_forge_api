import { QueryTypes } from 'sequelize'

import {
    Blog,
    Chapter,
    Comment,
    Course,
    CourseCategory,
    Lesson,
    Roadmap,
    RoadmapCheckpoint,
    RoadmapCheckpointCourse,
    User,
    UserCourse,
    UserLessonProgress,
} from '../models'
import { sequelize } from '~/config/database'
import handleServiceError from '~/utils/handleServiceError'

class StatsService {
    getStats = async () => {
        const user_count = await User.count()

        return {
            user_count,
        }
    }

    getAdminOverview = async () => {
        try {
            const [
                usersTotal,
                usersActive,
                usersBlocked,
                adminsCount,
                coursesTotal,
                coursesPublished,
                chaptersTotal,
                lessonsTotal,
                enrollmentsTotal,
                enrollmentsCompleted,
                lessonCompletionsTotal,
                blogsTotal,
                commentsTotal,
                roadmapsTotal,
                roadmapsPublished,
                checkpointsTotal,
                roadmapLinkedCoursesTotal,
                coursesByCategoryRows,
                coursesByLevelRows,
                lessonsByTypeRows,
                topCourses,
                recentUsers,
                recentBlogs,
                roadmaps,
            ] = await Promise.all([
                User.count(),
                User.count({ where: { is_active: true, is_blocked: false } }),
                User.count({ where: { is_blocked: true } }),
                User.count({ where: { role: 'admin' } }),
                Course.unscoped().count(),
                Course.count(),
                Chapter.count(),
                Lesson.count(),
                UserCourse.count(),
                UserCourse.count({ where: { status: 'COMPLETED' } }),
                UserLessonProgress.count({ where: { status: 'COMPLETED' } }),
                Blog.count(),
                Comment.count(),
                Roadmap.count(),
                Roadmap.count({ where: { status: 'PUBLISHED' } }),
                RoadmapCheckpoint.count(),
                RoadmapCheckpointCourse.count(),
                sequelize.query<{
                    id: string
                    name: string
                    course_count: string | number
                    total_students: string | number
                }>(
                    `
                    SELECT cc.id,
                           cc.name,
                           COUNT(c.id) AS course_count,
                           COALESCE(SUM(c.student_count), 0) AS total_students
                    FROM course_categories cc
                    LEFT JOIN courses c ON c.category_id = cc.id
                    GROUP BY cc.id, cc.name
                    ORDER BY course_count DESC, total_students DESC, cc.name ASC
                    `,
                    { type: QueryTypes.SELECT },
                ),
                sequelize.query<{ level: string; count: string | number }>(
                    `
                    SELECT level, COUNT(id) AS count
                    FROM courses
                    GROUP BY level
                    `,
                    { type: QueryTypes.SELECT },
                ),
                sequelize.query<{ type: string; count: string | number }>(
                    `
                    SELECT type, COUNT(id) AS count
                    FROM lessons
                    GROUP BY type
                    `,
                    { type: QueryTypes.SELECT },
                ),
                Course.findAll({
                    order: [['student_count', 'DESC']],
                    limit: 5,
                    attributes: ['id', 'title', 'slug', 'level', 'student_count', 'thumbnail_path', 'status'],
                    include: [
                        {
                            model: CourseCategory,
                            as: 'category',
                            attributes: ['id', 'name'],
                        },
                    ],
                }),
                User.findAll({
                    order: [['created_at', 'DESC']],
                    limit: 5,
                    attributes: [
                        'id',
                        'first_name',
                        'last_name',
                        'nickname',
                        'avatar_path',
                        'role',
                        'is_active',
                        'is_blocked',
                        'sign_in_provider',
                        'created_at',
                    ],
                }),
                Blog.findAll({
                    order: [['created_at', 'DESC']],
                    limit: 5,
                    attributes: ['id', 'title', 'slug', 'created_at'],
                    include: [
                        {
                            model: User,
                            as: 'author',
                            attributes: ['id', 'first_name', 'last_name', 'nickname', 'avatar_path'],
                        },
                    ],
                }),
                Roadmap.findAll({
                    order: [
                        ['sort_order', 'ASC'],
                        ['created_at', 'ASC'],
                    ],
                    include: [
                        {
                            model: RoadmapCheckpoint,
                            as: 'checkpoints',
                            attributes: ['id', 'estimated_hours'],
                            include: [
                                {
                                    model: RoadmapCheckpointCourse,
                                    as: 'checkpoint_courses',
                                    attributes: ['course_id'],
                                },
                            ],
                        },
                    ],
                }),
            ])

            const roadmapSummaries = roadmaps.map((roadmap) => {
                const checkpoints = roadmap.checkpoints ?? []
                const linkedCourses = new Set<string>()
                let totalHours = 0
                checkpoints.forEach((cp) => {
                    totalHours += cp.estimated_hours ?? 0
                    cp.checkpoint_courses?.forEach((cc) => linkedCourses.add(cc.course_id))
                })

                return {
                    id: roadmap.id,
                    title: roadmap.title,
                    slug: roadmap.slug,
                    status: roadmap.status,
                    icon_name: roadmap.icon_name,
                    estimated_duration: roadmap.estimated_duration,
                    checkpoints_count: checkpoints.length,
                    courses_count: linkedCourses.size,
                    total_estimated_hours: totalHours,
                }
            })

            return {
                overview: {
                    users_total: usersTotal,
                    users_active: usersActive,
                    users_blocked: usersBlocked,
                    admins_count: adminsCount,
                    courses_total: coursesTotal,
                    courses_published: coursesPublished,
                    chapters_total: chaptersTotal,
                    lessons_total: lessonsTotal,
                    enrollments_total: enrollmentsTotal,
                    enrollments_completed: enrollmentsCompleted,
                    lesson_completions_total: lessonCompletionsTotal,
                    blogs_total: blogsTotal,
                    comments_total: commentsTotal,
                    roadmaps_total: roadmapsTotal,
                    roadmaps_published: roadmapsPublished,
                    checkpoints_total: checkpointsTotal,
                    roadmap_linked_courses_total: roadmapLinkedCoursesTotal,
                },
                courses_by_category: coursesByCategoryRows.map((row) => ({
                    id: row.id,
                    name: row.name,
                    course_count: Number(row.course_count) || 0,
                    total_students: Number(row.total_students) || 0,
                })),
                courses_by_level: coursesByLevelRows.map((row) => ({
                    level: row.level,
                    count: Number(row.count) || 0,
                })),
                lessons_by_type: lessonsByTypeRows.map((row) => ({
                    type: row.type,
                    count: Number(row.count) || 0,
                })),
                top_courses: topCourses,
                recent_users: recentUsers,
                recent_blogs: recentBlogs,
                roadmaps: roadmapSummaries,
                generated_at: new Date().toISOString(),
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new StatsService()
