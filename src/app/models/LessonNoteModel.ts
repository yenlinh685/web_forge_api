import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'

class LessonNote extends Model<InferAttributes<LessonNote>, InferCreationAttributes<LessonNote>> {
    declare id: CreationOptional<string>
    declare user_id: string
    declare lesson_id: string
    declare title: string
    declare content: string
    declare lesson_time: CreationOptional<number | null>
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' })
        this.belongsTo(models.Lesson, { foreignKey: 'lesson_id', as: 'lesson' })
    }
}

LessonNote.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        lesson_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'lessons',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        title: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },
        content: {
            type: DataTypes.TEXT('medium'),
            allowNull: false,
        },
        lesson_time: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: true,
            defaultValue: null,
        },
    },
    {
        tableName: 'lesson_notes',
        sequelize,
        indexes: [
            {
                fields: ['user_id', 'lesson_id'],
                name: 'lesson_notes_user_id_lesson_id_idx',
            },
            {
                fields: ['user_id', 'lesson_id', 'lesson_time'],
                name: 'lesson_notes_user_lesson_time_idx',
            },
        ],
    },
)

export default LessonNote
