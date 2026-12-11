import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Course from './CourseModel'
import RoadmapCheckpoint from './RoadmapCheckpointModel'

class RoadmapCheckpointCourse extends Model<
    InferAttributes<RoadmapCheckpointCourse>,
    InferCreationAttributes<RoadmapCheckpointCourse>
> {
    declare id: CreationOptional<string>
    declare checkpoint_id: string
    declare course_id: string
    declare sort_order: CreationOptional<number>
    declare is_required: CreationOptional<boolean>
    declare note: string | null
    declare created_at?: Date
    declare updated_at?: Date

    declare checkpoint?: RoadmapCheckpoint | null
    declare course?: Course | null

    static associate(models: any) {
        this.belongsTo(models.RoadmapCheckpoint, { foreignKey: 'checkpoint_id', as: 'checkpoint' })
        this.belongsTo(models.Course, { foreignKey: 'course_id', as: 'course' })
    }
}

RoadmapCheckpointCourse.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        checkpoint_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'roadmap_checkpoints',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        course_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'courses',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        sort_order: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        is_required: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true,
        },
        note: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
    },
    {
        tableName: 'roadmap_checkpoint_courses',
        sequelize,
        indexes: [
            {
                unique: true,
                fields: ['checkpoint_id', 'course_id'],
                name: 'roadmap_checkpoint_courses_unique',
            },
            {
                fields: ['course_id'],
                name: 'roadmap_checkpoint_courses_course_idx',
            },
        ],
    },
)

export default RoadmapCheckpointCourse
