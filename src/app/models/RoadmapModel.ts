import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import RoadmapCheckpoint from './RoadmapCheckpointModel'
import User from './UserModel'
import { ROADMAP_STATUS, RoadmapStatus } from '~/types/roadmap.type'

class Roadmap extends Model<InferAttributes<Roadmap>, InferCreationAttributes<Roadmap>> {
    declare id: CreationOptional<string>
    declare title: string
    declare slug: string
    declare subtitle: string | null
    declare description: string | null
    declare icon_name: string | null
    declare accent_color: string | null
    declare estimated_duration: string | null
    declare status: CreationOptional<RoadmapStatus>
    declare sort_order: CreationOptional<number>
    declare created_by: string | null
    declare created_at?: Date
    declare updated_at?: Date

    declare creator?: User | null
    declare checkpoints?: RoadmapCheckpoint[] | null

    static associate(models: any) {
        this.belongsTo(models.User, { foreignKey: 'created_by', as: 'creator' })
        this.hasMany(models.RoadmapCheckpoint, { foreignKey: 'roadmap_id', as: 'checkpoints' })
    }
}

Roadmap.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        title: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },
        slug: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true,
        },
        subtitle: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        icon_name: {
            type: DataTypes.STRING(64),
            allowNull: true,
        },
        accent_color: {
            type: DataTypes.STRING(32),
            allowNull: true,
        },
        estimated_duration: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
        status: {
            type: DataTypes.ENUM(...ROADMAP_STATUS),
            allowNull: false,
            defaultValue: 'PUBLISHED',
        },
        sort_order: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        created_by: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: 'users',
                key: 'id',
            },
            onDelete: 'SET NULL',
            onUpdate: 'CASCADE',
        },
    },
    {
        tableName: 'roadmaps',
        sequelize,
        indexes: [
            {
                fields: ['status', 'sort_order'],
                name: 'roadmaps_status_sort_order_idx',
            },
        ],
    },
)

export default Roadmap
