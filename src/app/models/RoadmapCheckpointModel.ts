import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Course from './CourseModel'
import RoadmapCheckpointCourse from './RoadmapCheckpointCourseModel'
import Roadmap from './RoadmapModel'
import { COURSE_LEVELS, CourseLevel } from '~/types/course.type'
import { CHECKPOINT_NODE_TYPE, CheckpointNodeType, CheckpointResources } from '~/types/roadmap.type'

class RoadmapCheckpoint extends Model<InferAttributes<RoadmapCheckpoint>, InferCreationAttributes<RoadmapCheckpoint>> {
    declare id: CreationOptional<string>
    declare roadmap_id: string
    declare title: string
    declare summary: string | null
    declare detail: string | null
    declare phase_label: string | null
    declare level: CreationOptional<CourseLevel>
    declare node_type: CreationOptional<CheckpointNodeType>
    declare estimated_hours: number | null
    declare resources: CheckpointResources | null
    declare sort_order: CreationOptional<number>
    declare is_optional: CreationOptional<boolean>
    declare created_at?: Date
    declare updated_at?: Date

    declare roadmap?: Roadmap | null
    declare checkpoint_courses?: RoadmapCheckpointCourse[] | null
    declare courses?: Course[] | null

    static associate(models: any) {
        this.belongsTo(models.Roadmap, { foreignKey: 'roadmap_id', as: 'roadmap' })
        this.hasMany(models.RoadmapCheckpointCourse, {
            foreignKey: 'checkpoint_id',
            as: 'checkpoint_courses',
        })
        this.belongsToMany(models.Course, {
            through: models.RoadmapCheckpointCourse,
            foreignKey: 'checkpoint_id',
            otherKey: 'course_id',
            as: 'courses',
        })
    }
}

RoadmapCheckpoint.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        roadmap_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'roadmaps',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        title: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },
        summary: {
            type: DataTypes.STRING(500),
            allowNull: true,
        },
        detail: {
            type: DataTypes.TEXT('long'),
            allowNull: true,
        },
        phase_label: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
        level: {
            type: DataTypes.ENUM(...COURSE_LEVELS),
            allowNull: false,
            defaultValue: 'BEGINNER',
        },
        node_type: {
            type: DataTypes.ENUM(...CHECKPOINT_NODE_TYPE),
            allowNull: false,
            defaultValue: 'CORE',
        },
        estimated_hours: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        resources: {
            type: DataTypes.JSON,
            allowNull: true,
            get() {
                const raw = this.getDataValue('resources') as unknown
                if (typeof raw === 'string') {
                    try {
                        return JSON.parse(raw)
                    } catch {
                        return null
                    }
                }
                return raw ?? null
            },
        },
        sort_order: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        is_optional: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },
    },
    {
        tableName: 'roadmap_checkpoints',
        sequelize,
        indexes: [
            {
                fields: ['roadmap_id', 'sort_order'],
                name: 'roadmap_checkpoints_roadmap_sort_idx',
            },
        ],
    },
)

export default RoadmapCheckpoint
