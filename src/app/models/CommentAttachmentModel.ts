import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Comment from './CommentModel'
import { resolveStorageUrl } from './helpers/resolveStorageUrl'

class CommentAttachment extends Model<InferAttributes<CommentAttachment>, InferCreationAttributes<CommentAttachment>> {
    declare id: CreationOptional<string>
    declare comment_id: string
    declare file_path: string
    declare file_url: CreationOptional<string | null>
    declare file_name: CreationOptional<string | null>
    declare mime_type: CreationOptional<string | null>
    declare file_size: CreationOptional<number | null>
    declare created_at?: Date
    declare updated_at?: Date

    /**
     * Associated & virtual fields
     */
    declare comment?: Comment | null

    static associate(models: any) {
        this.belongsTo(models.Comment, { foreignKey: 'comment_id', as: 'comment' })
    }
}

CommentAttachment.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        comment_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'comments',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        file_path: {
            type: DataTypes.STRING(500),
            allowNull: false,
            get() {
                // Ẩn file_path thô khi serialize, trả qua virtual field file_url
                return undefined
            },
        },
        file_url: {
            type: DataTypes.VIRTUAL,
            allowNull: true,
            get() {
                return resolveStorageUrl(this.getDataValue('file_path'))
            },
        },
        file_name: {
            type: DataTypes.STRING(255),
            allowNull: true,
            defaultValue: null,
        },
        mime_type: {
            type: DataTypes.STRING(100),
            allowNull: true,
            defaultValue: null,
        },
        file_size: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: true,
            defaultValue: null,
        },
    },
    {
        tableName: 'comment_attachments',
        sequelize,
        indexes: [
            {
                fields: ['comment_id'],
                name: 'comment_attachments_comment_id_idx',
            },
        ],
    },
)

export default CommentAttachment
