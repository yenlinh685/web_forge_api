import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'

class CourseChapter extends Model<InferAttributes<CourseChapter>, InferCreationAttributes<CourseChapter>> {
    declare id: CreationOptional<string>
    declare course_id: string
    declare title: string
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.Course, { foreignKey: 'course_id', as: 'course' })
        this.hasMany(models.ChapterLesson, { foreignKey: 'chapter_id', as: 'lessons' })
    }
}

CourseChapter.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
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
        title: {
            type: DataTypes.STRING,
            allowNull: false,
        },
    },
    {
        tableName: 'course_chapters',
        sequelize,
    },
)

export default CourseChapter
