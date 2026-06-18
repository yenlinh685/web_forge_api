import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'

class LessonCoding extends Model<InferAttributes<LessonCoding>, InferCreationAttributes<LessonCoding>> {
    declare id: CreationOptional<string>
    declare lesson_id: string
    declare test_cases: string // json type
    declare hints: string | null // json type
    declare description: string
    declare created_at?: Date
    declare updated_at?: Date

    static associate(models: any) {
        this.belongsTo(models.Lesson, { foreignKey: 'lesson_id', as: 'lesson' })
        this.hasMany(models.LessonCodingFile, { foreignKey: 'coding_id', as: 'coding_files' })
    }
}

LessonCoding.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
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
        test_cases: {
            type: DataTypes.JSON,
            allowNull: false,
            get() {
                const rawValue = this.getDataValue('test_cases')
                if (typeof rawValue === 'string') {
                    try {
                        return JSON.parse(rawValue)
                    } catch {
                        return rawValue
                    }
                }
                return rawValue
            },
        },
        hints: {
            type: DataTypes.JSON,
            allowNull: true,
            get() {
                const rawValue = this.getDataValue('hints')
                if (typeof rawValue === 'string') {
                    try {
                        return JSON.parse(rawValue)
                    } catch {
                        return rawValue
                    }
                }
                return rawValue
            },
        },
        description: {
            type: DataTypes.STRING,
            allowNull: true,
        },
    },
    {
        tableName: 'lesson_codings',
        sequelize,
    },
)

export default LessonCoding
