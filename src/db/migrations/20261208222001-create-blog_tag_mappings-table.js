'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('blog_tag_mappings', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            blog_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'blogs',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            tag_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'blog_tags',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
            },
        })

        await queryInterface.addIndex('blog_tag_mappings', ['blog_id', 'tag_id'], {
            unique: true,
            name: 'blog_tag_mappings_blog_tag_unique',
        })

        await queryInterface.addIndex('blog_tag_mappings', ['tag_id'], {
            name: 'blog_tag_mappings_tag_id_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('blog_tag_mappings')
    },
}
