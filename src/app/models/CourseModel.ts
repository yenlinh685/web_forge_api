import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import { resolveStorageUrl } from './helpers/resolveStorageUrl'

class Course extends Model<InferAttributes<Course>, InferCreationAttributes<Course>> {
    declare id: CreationOptional<string>
    declare category_id: string | null
    declare level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
    declare title: string
    declare description: string
    declare thumbnail_path: string | null
    declare thumbnail_url: string | null
    declare status: CreationOptional<'PUBLISHED' | 'ARCHIVED'>
    declare sort_order: CreationOptional<number>
    declare slug: string
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.CourseCategory, { foreignKey: 'category_id' })
        this.hasMany(models.UserCourse, { foreignKey: 'course_id' })
    }
}

Course.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        category_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: 'course_categories',
                key: 'id',
            },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
        },
        level: {
            type: DataTypes.ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED'),
            allowNull: false,
        },
        title: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        thumbnail_path: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        thumbnail_url: {
            type: DataTypes.VIRTUAL,
            allowNull: true,
            get() {
                return resolveStorageUrl(this.thumbnail_path)
            },
        },
        status: {
            type: DataTypes.ENUM('PUBLISHED', 'ARCHIVED'),
            allowNull: false,
            defaultValue: 'PUBLISHED',
        },
        sort_order: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 999,
        },
        slug: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,
        },
    },
    {
        tableName: 'courses',
        sequelize,
    },
)

export default Course
