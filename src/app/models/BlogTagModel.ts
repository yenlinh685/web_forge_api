import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { v7 as uuidv7 } from 'uuid'

import { sequelize } from '../../config/database'
import Blog from './BlogModel'
import BlogTagMapping from './BlogTagMappingModel'

class BlogTag extends Model<InferAttributes<BlogTag>, InferCreationAttributes<BlogTag>> {
    declare id: CreationOptional<string>
    declare name: string
    declare slug: string
    declare created_at?: Date
    declare updated_at?: Date

    /**
     * Associated & virtual fields
     */
    declare blogs?: Blog[] | null
    declare blog_mappings?: BlogTagMapping[] | null

    static associate(models: any) {
        this.hasMany(models.BlogTagMapping, { foreignKey: 'tag_id', as: 'blog_mappings' })
        this.belongsToMany(models.Blog, {
            through: models.BlogTagMapping,
            foreignKey: 'tag_id',
            otherKey: 'blog_id',
            as: 'blogs',
        })
    }
}

BlogTag.init(
    {
        id: {
            type: DataTypes.UUID,
            primaryKey: true,
            allowNull: false,
            defaultValue: uuidv7,
        },
        name: {
            type: DataTypes.STRING(50),
            allowNull: false,
        },
        slug: {
            type: DataTypes.STRING(80),
            allowNull: false,
            unique: true,
        },
    },
    {
        tableName: 'blog_tags',
        sequelize,
    },
)

export default BlogTag
