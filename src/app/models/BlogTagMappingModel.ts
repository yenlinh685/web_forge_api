import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Blog from './BlogModel'
import BlogTag from './BlogTagModel'

class BlogTagMapping extends Model<InferAttributes<BlogTagMapping>, InferCreationAttributes<BlogTagMapping>> {
    declare id: CreationOptional<string>
    declare blog_id: string
    declare tag_id: string
    declare created_at?: Date
    declare updated_at?: Date

    /**
     * Associated & virtual fields
     */
    declare blog?: Blog | null
    declare tag?: BlogTag | null

    static associate(models: any) {
        this.belongsTo(models.Blog, { foreignKey: 'blog_id', as: 'blog' })
        this.belongsTo(models.BlogTag, { foreignKey: 'tag_id', as: 'tag' })
    }
}

BlogTagMapping.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        blog_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'blogs',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        tag_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'blog_tags',
                key: 'id',
            },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
    },
    {
        tableName: 'blog_tag_mappings',
        sequelize,
        indexes: [
            {
                unique: true,
                fields: ['blog_id', 'tag_id'],
                name: 'blog_tag_mappings_blog_tag_unique',
            },
            {
                fields: ['tag_id'],
                name: 'blog_tag_mappings_tag_id_idx',
            },
        ],
    },
)

export default BlogTagMapping
