import crypto from 'crypto'
import { Op, QueryTypes } from 'sequelize'
import slugify from 'slugify'

import { BadRequestError, ConflictError, NotFoundError } from '../errors/errors'
import {
    Course,
    CourseCategory,
    CourseTag,
    Roadmap,
    RoadmapCheckpoint,
    RoadmapCheckpointCourse,
    UserCourse,
} from '../models'
import { sequelize } from '~/config/database'
import { CourseLevel } from '~/types/course.type'
import { CheckpointNodeType, CheckpointProgressStatus, CheckpointResources, RoadmapStatus } from '~/types/roadmap.type'
import handleServiceError from '~/utils/handleServiceError'

interface CourseProgressStats {
    total_lessons: number
    completed_lessons: number
    in_progress_lessons: number
    is_joined: boolean
    course_status: 'ENROLLED' | 'COMPLETED' | null
    progress_percent: number
}

class RoadmapService {
    private generateUniqueSlug = async (titleOrSlug: string, excludeId?: string): Promise<string> => {
        const baseSlug = (slugify(titleOrSlug, { lower: true, locale: 'vi', strict: true }) || 'roadmap').slice(0, 240)

        const existing = await Roadmap.findOne({
            where: {
                slug: baseSlug,
                ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
            },
            attributes: ['id'],
        })

        if (!existing) {
            return baseSlug
        }

        const suffix = crypto.randomBytes(3).toString('hex')
        return `${baseSlug}-${suffix}`
    }

    /**
     * Tính tiến độ cho tất cả course_id trong roadmap từ single source of truth:
     * chapters -> lessons và user_lesson_progress + user_courses.
     */
    private getCourseProgressMap = async (
        courseIds: string[],
        currentUserId?: string,
    ): Promise<Map<string, CourseProgressStats>> => {
        const progressMap = new Map<string, CourseProgressStats>()
        const uniqueCourseIds = Array.from(new Set(courseIds))

        if (uniqueCourseIds.length === 0) {
            return progressMap
        }

        const lessonCountRows = await sequelize.query<{ course_id: string; total_lessons: string | number }>(
            `
            SELECT c.course_id, COUNT(l.id) AS total_lessons
            FROM lessons l
            INNER JOIN chapters c ON c.id = l.chapter_id
            WHERE c.course_id IN (:courseIds)
            GROUP BY c.course_id
            `,
            {
                replacements: { courseIds: uniqueCourseIds },
                type: QueryTypes.SELECT,
            },
        )

        const totalLessonsByCourse = new Map<string, number>()
        lessonCountRows.forEach((row) => {
            totalLessonsByCourse.set(row.course_id, Number(row.total_lessons) || 0)
        })

        const completedByCourse = new Map<string, number>()
        const inProgressByCourse = new Map<string, number>()
        const userCourseMap = new Map<string, 'ENROLLED' | 'COMPLETED'>()

        if (currentUserId) {
            const [userProgressRows, userCourses] = await Promise.all([
                sequelize.query<{
                    course_id: string
                    completed_lessons: string | number
                    in_progress_lessons: string | number
                }>(
                    `
                    SELECT c.course_id,
                           SUM(CASE WHEN ulp.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed_lessons,
                           SUM(CASE WHEN ulp.status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS in_progress_lessons
                    FROM user_lesson_progress ulp
                    INNER JOIN lessons l ON l.id = ulp.lesson_id
                    INNER JOIN chapters c ON c.id = l.chapter_id
                    WHERE ulp.user_id = :userId
                      AND c.course_id IN (:courseIds)
                    GROUP BY c.course_id
                    `,
                    {
                        replacements: { userId: currentUserId, courseIds: uniqueCourseIds },
                        type: QueryTypes.SELECT,
                    },
                ),
                UserCourse.findAll({
                    where: {
                        user_id: currentUserId,
                        course_id: {
                            [Op.in]: uniqueCourseIds,
                        },
                    },
                    attributes: ['course_id', 'status'],
                    raw: true,
                }),
            ])

            userProgressRows.forEach((row) => {
                completedByCourse.set(row.course_id, Number(row.completed_lessons) || 0)
                inProgressByCourse.set(row.course_id, Number(row.in_progress_lessons) || 0)
            })

            userCourses.forEach((uc) => {
                userCourseMap.set(uc.course_id, uc.status)
            })
        }

        uniqueCourseIds.forEach((courseId) => {
            const totalLessons = totalLessonsByCourse.get(courseId) ?? 0
            const completedLessons = completedByCourse.get(courseId) ?? 0
            const inProgressLessons = inProgressByCourse.get(courseId) ?? 0
            const courseStatus = userCourseMap.get(courseId) ?? null
            const isJoined = courseStatus !== null

            let progressPercent = 0
            if (courseStatus === 'COMPLETED') {
                progressPercent = 100
            } else if (totalLessons > 0) {
                progressPercent = Math.min(100, Math.round((completedLessons / totalLessons) * 100))
            }

            progressMap.set(courseId, {
                total_lessons: totalLessons,
                completed_lessons: completedLessons,
                in_progress_lessons: inProgressLessons,
                is_joined: isJoined,
                course_status: courseStatus,
                progress_percent: progressPercent,
            })
        })

        return progressMap
    }

    private computeCheckpointProgress = (
        linkedCourses: Array<{
            is_required: boolean
            progress: CourseProgressStats
        }>,
    ): { progress_status: CheckpointProgressStatus; progress_percent: number } => {
        if (linkedCourses.length === 0) {
            return { progress_status: 'NOT_STARTED', progress_percent: 0 }
        }

        const requiredCourses = linkedCourses.filter((item) => item.is_required)
        const trackedCourses = requiredCourses.length > 0 ? requiredCourses : linkedCourses

        const progressPercent = Math.round(
            trackedCourses.reduce((sum, item) => sum + item.progress.progress_percent, 0) / trackedCourses.length,
        )

        const allCompleted = trackedCourses.every((item) => {
            if (item.progress.course_status === 'COMPLETED') return true
            return item.progress.total_lessons > 0 && item.progress.completed_lessons >= item.progress.total_lessons
        })

        if (allCompleted) {
            return { progress_status: 'COMPLETED', progress_percent: 100 }
        }

        const anyStarted = trackedCourses.some(
            (item) =>
                item.progress.is_joined || item.progress.completed_lessons > 0 || item.progress.in_progress_lessons > 0,
        )

        return {
            progress_status: anyStarted ? 'IN_PROGRESS' : 'NOT_STARTED',
            progress_percent: progressPercent,
        }
    }

    getRoadmaps = async ({
        currentUserId,
        isAdmin,
        includeAll,
        status,
        q,
    }: {
        currentUserId?: string
        isAdmin?: boolean
        includeAll?: boolean
        status?: RoadmapStatus
        q?: string
    }) => {
        try {
            const whereClause: Record<string, any> = {}

            if (isAdmin && includeAll) {
                if (status) {
                    whereClause.status = status
                }
            } else {
                whereClause.status = 'PUBLISHED'
            }

            if (q) {
                whereClause[Op.or as any] = [{ title: { [Op.like]: `%${q}%` } }, { subtitle: { [Op.like]: `%${q}%` } }]
            }

            const roadmaps = await Roadmap.findAll({
                where: whereClause,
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
                                attributes: ['course_id', 'is_required'],
                            },
                        ],
                    },
                ],
            })

            const allCourseIds: string[] = []
            roadmaps.forEach((roadmap) => {
                roadmap.checkpoints?.forEach((cp) => {
                    cp.checkpoint_courses?.forEach((cc) => {
                        allCourseIds.push(cc.course_id)
                    })
                })
            })

            const courseProgressMap = await this.getCourseProgressMap(allCourseIds, currentUserId)

            return roadmaps.map((roadmap) => {
                const checkpoints = roadmap.checkpoints ?? []
                const uniqueRoadmapCourses = new Set<string>()
                let totalHours = 0
                let completedCheckpointsCount = 0

                checkpoints.forEach((cp) => {
                    totalHours += cp.estimated_hours ?? 0
                    const linked = (cp.checkpoint_courses ?? []).map((cc) => {
                        uniqueRoadmapCourses.add(cc.course_id)
                        return {
                            is_required: cc.is_required,
                            progress: courseProgressMap.get(cc.course_id) ?? {
                                total_lessons: 0,
                                completed_lessons: 0,
                                in_progress_lessons: 0,
                                is_joined: false,
                                course_status: null,
                                progress_percent: 0,
                            },
                        }
                    })

                    const cpStatus = this.computeCheckpointProgress(linked)
                    if (cpStatus.progress_status === 'COMPLETED') {
                        completedCheckpointsCount += 1
                    }
                })

                const totalCheckpoints = checkpoints.length
                const progressPercent =
                    totalCheckpoints > 0 ? Math.round((completedCheckpointsCount / totalCheckpoints) * 100) : 0

                const plain = roadmap.toJSON() as any
                delete plain.checkpoints

                return {
                    ...plain,
                    checkpoints_count: totalCheckpoints,
                    courses_count: uniqueRoadmapCourses.size,
                    total_estimated_hours: totalHours,
                    completed_checkpoints_count: completedCheckpointsCount,
                    progress_percent: progressPercent,
                }
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    getRoadmapBySlug = async ({
        slug,
        currentUserId,
        isAdmin,
    }: {
        slug: string
        currentUserId?: string
        isAdmin?: boolean
    }) => {
        try {
            const roadmap = await Roadmap.findOne({
                where: {
                    slug,
                    ...(isAdmin ? {} : { status: 'PUBLISHED' }),
                },
                include: [
                    {
                        model: RoadmapCheckpoint,
                        as: 'checkpoints',
                        separate: true,
                        order: [
                            ['sort_order', 'ASC'],
                            ['created_at', 'ASC'],
                        ],
                        include: [
                            {
                                model: RoadmapCheckpointCourse,
                                as: 'checkpoint_courses',
                                separate: true,
                                order: [['sort_order', 'ASC']],
                                include: [
                                    {
                                        model: Course,
                                        as: 'course',
                                        required: false,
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
                                    },
                                ],
                            },
                        ],
                    },
                ],
            })

            if (!roadmap) {
                throw new NotFoundError({ message: 'Không tìm thấy lộ trình học tập' })
            }

            const courseIds: string[] = []
            roadmap.checkpoints?.forEach((cp) => {
                cp.checkpoint_courses?.forEach((cc) => {
                    if (cc.course) {
                        courseIds.push(cc.course.id)
                    }
                })
            })

            const courseProgressMap = await this.getCourseProgressMap(courseIds, currentUserId)

            let completedCheckpointsCount = 0
            let totalHours = 0
            const uniqueCourseIds = new Set<string>()

            const serializedCheckpoints = (roadmap.checkpoints ?? []).map((cp) => {
                totalHours += cp.estimated_hours ?? 0
                const checkpointPlain = cp.toJSON() as any

                const courses = (cp.checkpoint_courses ?? [])
                    .filter((cc) => Boolean(cc.course))
                    .map((cc) => {
                        const course = cc.course!
                        uniqueCourseIds.add(course.id)

                        const progress = courseProgressMap.get(course.id) ?? {
                            total_lessons: 0,
                            completed_lessons: 0,
                            in_progress_lessons: 0,
                            is_joined: false,
                            course_status: null,
                            progress_percent: 0,
                        }

                        const courseJson = course.toJSON() as any
                        return {
                            ...courseJson,
                            is_joined: progress.is_joined,
                            total_lessons: progress.total_lessons,
                            completed_lessons: progress.completed_lessons,
                            progress_percent: progress.progress_percent,
                            course_status: progress.course_status,
                            pivot: {
                                id: cc.id,
                                sort_order: cc.sort_order,
                                is_required: cc.is_required,
                                note: cc.note,
                            },
                        }
                    })

                const { progress_status, progress_percent } = this.computeCheckpointProgress(
                    courses.map((c) => ({
                        is_required: c.pivot.is_required,
                        progress: courseProgressMap.get(c.id) ?? {
                            total_lessons: 0,
                            completed_lessons: 0,
                            in_progress_lessons: 0,
                            is_joined: false,
                            course_status: null,
                            progress_percent: 0,
                        },
                    })),
                )

                if (progress_status === 'COMPLETED') {
                    completedCheckpointsCount += 1
                }

                delete checkpointPlain.checkpoint_courses

                return {
                    ...checkpointPlain,
                    courses,
                    progress_status,
                    progress_percent,
                }
            })

            const totalCheckpoints = serializedCheckpoints.length
            const overallProgressPercent =
                totalCheckpoints > 0 ? Math.round((completedCheckpointsCount / totalCheckpoints) * 100) : 0

            const roadmapJson = roadmap.toJSON() as any
            return {
                ...roadmapJson,
                checkpoints: serializedCheckpoints,
                checkpoints_count: totalCheckpoints,
                courses_count: uniqueCourseIds.size,
                total_estimated_hours: totalHours,
                completed_checkpoints_count: completedCheckpointsCount,
                progress_percent: overallProgressPercent,
            }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    createRoadmap = async ({
        title,
        slug,
        subtitle,
        description,
        icon_name,
        accent_color,
        estimated_duration,
        status,
        sort_order,
        currentUserId,
    }: {
        title: string
        slug?: string
        subtitle?: string | null
        description?: string | null
        icon_name?: string | null
        accent_color?: string | null
        estimated_duration?: string | null
        status?: RoadmapStatus
        sort_order?: number
        currentUserId: string
    }) => {
        try {
            let finalSlug: string
            if (slug) {
                const normalized = slugify(slug, { lower: true, locale: 'vi', strict: true })
                const existingSlug = await Roadmap.findOne({ where: { slug: normalized }, attributes: ['id'] })
                if (existingSlug) {
                    throw new ConflictError({ message: 'Slug lộ trình đã tồn tại' })
                }
                finalSlug = normalized
            } else {
                finalSlug = await this.generateUniqueSlug(title)
            }

            let nextSortOrder = sort_order
            if (nextSortOrder === undefined) {
                const lastRoadmap = await Roadmap.findOne({
                    order: [['sort_order', 'DESC']],
                    attributes: ['sort_order'],
                })
                nextSortOrder = (lastRoadmap?.get('sort_order') ?? 0) + 10
            }

            return await Roadmap.create({
                title,
                slug: finalSlug,
                subtitle: subtitle ?? null,
                description: description ?? null,
                icon_name: icon_name ?? null,
                accent_color: accent_color ?? null,
                estimated_duration: estimated_duration ?? null,
                status: status ?? 'PUBLISHED',
                sort_order: nextSortOrder,
                created_by: currentUserId,
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateRoadmap = async ({
        roadmapId,
        data,
    }: {
        roadmapId: string
        data: {
            title?: string
            slug?: string
            subtitle?: string | null
            description?: string | null
            icon_name?: string | null
            accent_color?: string | null
            estimated_duration?: string | null
            status?: RoadmapStatus
            sort_order?: number
        }
    }) => {
        try {
            const roadmap = await Roadmap.findByPk(roadmapId)
            if (!roadmap) {
                throw new NotFoundError({ message: 'Không tìm thấy lộ trình' })
            }

            const updatePayload = { ...data }

            if (updatePayload.slug !== undefined) {
                const normalizedSlug = slugify(updatePayload.slug, { lower: true, locale: 'vi', strict: true })
                if (!normalizedSlug) {
                    throw new BadRequestError({ message: 'Slug lộ trình không hợp lệ' })
                }

                const existing = await Roadmap.findOne({
                    where: {
                        slug: normalizedSlug,
                        id: { [Op.ne]: roadmapId },
                    },
                    attributes: ['id'],
                })

                if (existing) {
                    throw new ConflictError({ message: 'Slug lộ trình đã tồn tại' })
                }

                updatePayload.slug = normalizedSlug
            }

            await roadmap.update(updatePayload)
            return roadmap
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteRoadmap = async (roadmapId: string) => {
        try {
            const roadmap = await Roadmap.findByPk(roadmapId)
            if (!roadmap) {
                throw new NotFoundError({ message: 'Không tìm thấy lộ trình' })
            }

            await roadmap.destroy()
            return { id: roadmapId }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    createCheckpoint = async ({
        roadmapId,
        data,
    }: {
        roadmapId: string
        data: {
            title: string
            summary?: string | null
            detail?: string | null
            phase_label?: string | null
            level?: CourseLevel
            node_type?: CheckpointNodeType
            estimated_hours?: number | null
            resources?: CheckpointResources | null
            sort_order?: number
            is_optional?: boolean
        }
    }) => {
        try {
            const roadmap = await Roadmap.findByPk(roadmapId, { attributes: ['id'] })
            if (!roadmap) {
                throw new NotFoundError({ message: 'Không tìm thấy lộ trình' })
            }

            let nextSortOrder = data.sort_order
            if (nextSortOrder === undefined) {
                const lastCheckpoint = await RoadmapCheckpoint.findOne({
                    where: { roadmap_id: roadmapId },
                    order: [['sort_order', 'DESC']],
                    attributes: ['sort_order'],
                })
                nextSortOrder = (lastCheckpoint?.get('sort_order') ?? 0) + 10
            }

            return await RoadmapCheckpoint.create({
                roadmap_id: roadmapId,
                title: data.title,
                summary: data.summary ?? null,
                detail: data.detail ?? null,
                phase_label: data.phase_label ?? null,
                level: data.level ?? 'BEGINNER',
                node_type: data.node_type ?? 'CORE',
                estimated_hours: data.estimated_hours ?? null,
                resources: data.resources ?? null,
                sort_order: nextSortOrder,
                is_optional: data.is_optional ?? false,
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }

    updateCheckpoint = async ({
        roadmapId,
        checkpointId,
        data,
    }: {
        roadmapId: string
        checkpointId: string
        data: {
            title?: string
            summary?: string | null
            detail?: string | null
            phase_label?: string | null
            level?: CourseLevel
            node_type?: CheckpointNodeType
            estimated_hours?: number | null
            resources?: CheckpointResources | null
            sort_order?: number
            is_optional?: boolean
        }
    }) => {
        try {
            const checkpoint = await RoadmapCheckpoint.findOne({
                where: { id: checkpointId, roadmap_id: roadmapId },
            })

            if (!checkpoint) {
                throw new NotFoundError({ message: 'Không tìm thấy checkpoint trong lộ trình' })
            }

            await checkpoint.update(data)
            return checkpoint
        } catch (error) {
            return handleServiceError(error)
        }
    }

    deleteCheckpoint = async ({ roadmapId, checkpointId }: { roadmapId: string; checkpointId: string }) => {
        try {
            const checkpoint = await RoadmapCheckpoint.findOne({
                where: { id: checkpointId, roadmap_id: roadmapId },
            })

            if (!checkpoint) {
                throw new NotFoundError({ message: 'Không tìm thấy checkpoint trong lộ trình' })
            }

            await checkpoint.destroy()
            return { id: checkpointId }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    reorderCheckpoints = async ({ roadmapId, orderedIds }: { roadmapId: string; orderedIds: string[] }) => {
        try {
            const roadmap = await Roadmap.findByPk(roadmapId, { attributes: ['id'] })
            if (!roadmap) {
                throw new NotFoundError({ message: 'Không tìm thấy lộ trình' })
            }

            const existingCheckpoints = await RoadmapCheckpoint.findAll({
                where: { roadmap_id: roadmapId },
                attributes: ['id'],
                raw: true,
            })

            const existingIdSet = new Set(existingCheckpoints.map((cp) => cp.id))
            const uniqueOrderedIds = Array.from(new Set(orderedIds))

            if (
                uniqueOrderedIds.length !== existingCheckpoints.length ||
                uniqueOrderedIds.some((id) => !existingIdSet.has(id))
            ) {
                throw new BadRequestError({
                    message: 'Danh sách checkpoint không khớp với lộ trình hiện tại',
                })
            }

            await sequelize.transaction(async (transaction) => {
                await Promise.all(
                    uniqueOrderedIds.map((id, index) =>
                        RoadmapCheckpoint.update(
                            { sort_order: (index + 1) * 10 },
                            {
                                where: { id, roadmap_id: roadmapId },
                                transaction,
                            },
                        ),
                    ),
                )
            })

            return { roadmap_id: roadmapId, ordered_ids: uniqueOrderedIds }
        } catch (error) {
            return handleServiceError(error)
        }
    }

    syncCheckpointCourses = async ({
        roadmapId,
        checkpointId,
        courses,
    }: {
        roadmapId: string
        checkpointId: string
        courses: Array<{
            course_id: string
            sort_order?: number
            is_required?: boolean
            note?: string | null
        }>
    }) => {
        try {
            const checkpoint = await RoadmapCheckpoint.findOne({
                where: { id: checkpointId, roadmap_id: roadmapId },
                attributes: ['id'],
            })

            if (!checkpoint) {
                throw new NotFoundError({ message: 'Không tìm thấy checkpoint trong lộ trình' })
            }

            const dedupedCourses: typeof courses = []
            const seenCourseIds = new Set<string>()
            courses.forEach((item) => {
                if (!seenCourseIds.has(item.course_id)) {
                    seenCourseIds.add(item.course_id)
                    dedupedCourses.push(item)
                }
            })

            if (dedupedCourses.length > 0) {
                const foundCourses = await Course.unscoped().findAll({
                    where: {
                        id: {
                            [Op.in]: Array.from(seenCourseIds),
                        },
                    },
                    attributes: ['id'],
                    raw: true,
                })

                if (foundCourses.length !== seenCourseIds.size) {
                    throw new NotFoundError({ message: 'Có khóa học không tồn tại trong hệ thống' })
                }
            }

            await sequelize.transaction(async (transaction) => {
                await RoadmapCheckpointCourse.destroy({
                    where: { checkpoint_id: checkpointId },
                    transaction,
                })

                if (dedupedCourses.length > 0) {
                    await RoadmapCheckpointCourse.bulkCreate(
                        dedupedCourses.map((item, idx) => ({
                            checkpoint_id: checkpointId,
                            course_id: item.course_id,
                            sort_order: item.sort_order ?? (idx + 1) * 10,
                            is_required: item.is_required ?? true,
                            note: item.note ?? null,
                        })),
                        { transaction },
                    )
                }
            })

            return await RoadmapCheckpointCourse.findAll({
                where: { checkpoint_id: checkpointId },
                order: [['sort_order', 'ASC']],
                include: [
                    {
                        model: Course,
                        as: 'course',
                        include: [
                            { model: CourseCategory, as: 'category' },
                            { model: CourseTag, as: 'tag' },
                        ],
                    },
                ],
            })
        } catch (error) {
            return handleServiceError(error)
        }
    }
}

export default new RoadmapService()
